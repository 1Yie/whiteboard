import { useEffect, useRef, useState, useCallback } from 'react';
import { colorClashWsApi } from '@/api/ws/color-clash';
import type { ColorClashDrawMessage } from '@/api/ws/color-clash';
import type { ColorClashServerMessage } from '@/api/color-clash';

type ColorClashSocket = ReturnType<typeof colorClashWsApi.connect>;

type ServerMessage = ColorClashServerMessage;

type MessageListener = (message: ServerMessage) => void;

/**
 * 图色冲突游戏 WebSocket Hook
 * 管理 WebSocket 连接、消息分发、发送指令
 */
export function useColorClashWebSocket(enabled: boolean, roomId?: string) {
	const [isConnected, setIsConnected] = useState(false);
	const [isConnecting, setIsConnecting] = useState(false);

	const socketRef = useRef<ColorClashSocket | null>(null);
	const listenersRef = useRef<Set<MessageListener>>(new Set());
	const reconnectTimeoutRef = useRef<number | undefined>(undefined);
	const isAuthExpiringRef = useRef(false);

	useEffect(() => {
		if (!enabled || !roomId) {
			return;
		}

		function connect() {
			if (isAuthExpiringRef.current) return;
			try {
				setIsConnecting(true);
				const ws = colorClashWsApi.connect(roomId!);
				socketRef.current = ws;

				setIsConnected(true);
				setIsConnecting(false);
				if (reconnectTimeoutRef.current) {
					clearTimeout(reconnectTimeoutRef.current);
					reconnectTimeoutRef.current = undefined;
				}

				ws.subscribe((event: MessageEvent | { data: ServerMessage }) => {
					const message = event.data as ServerMessage;
					if (
						message.type === 'error' &&
						message.message.includes('会话已失效')
					) {
						console.error('检测到身份失效，正在销毁连接...');

						isAuthExpiringRef.current = true;

						if (reconnectTimeoutRef.current) {
							clearTimeout(reconnectTimeoutRef.current);
							reconnectTimeoutRef.current = undefined;
						}

						window.dispatchEvent(new CustomEvent('auth:session-expired'));

						ws.close();
						return;
					}
					try {
						const message = (event as MessageEvent).data as ServerMessage;

						// 分发给监听器
						listenersRef.current.forEach((listener) => {
							listener(message);
						});
					} catch (error) {
						console.error(
							'Failed to parse ColorClashWebSocket message:',
							error
						);
					}
				});
			} catch (error) {
				console.error('Failed to connect ColorClashWebSocket:', error);
				setIsConnecting(false);

				if (!reconnectTimeoutRef.current) {
					reconnectTimeoutRef.current = window.setTimeout(() => {
						connect();
					}, 3000) as unknown as number;
				}
			}
		}

		const handleAuthFailure = () => {
			console.warn('WebSocket 接收到认证失效指令，正在自我销毁...');
			isAuthExpiringRef.current = true;

			if (reconnectTimeoutRef.current) {
				clearTimeout(reconnectTimeoutRef.current);
				reconnectTimeoutRef.current = undefined;
			}

			if (socketRef.current) {
				try {
					socketRef.current.close();
				} catch (e) {
					console.log('关闭 WebSocket 连接失败:', e);
				}
				socketRef.current = null;
			}

			setIsConnected(false);
		};

		window.addEventListener('auth:session-expired', handleAuthFailure);
		window.addEventListener('auth:token-expired', handleAuthFailure);

		connect();

		return () => {
			isAuthExpiringRef.current = false;
			if (reconnectTimeoutRef.current) {
				clearTimeout(reconnectTimeoutRef.current);
			}
			if (socketRef.current?.close) {
				socketRef.current.close();
			}
			socketRef.current = null;

			window.removeEventListener('auth:session-expired', handleAuthFailure);
			window.removeEventListener('auth:token-expired', handleAuthFailure);
		};
	}, [enabled, roomId]);

	const sendDraw = useCallback(
		(data: ColorClashDrawMessage['data']) => {
			if (socketRef.current && isConnected) {
				colorClashWsApi.sendDraw(socketRef.current, data);
			}
		},
		[isConnected]
	);

	const sendGameStart = useCallback(() => {
		if (socketRef.current && isConnected) {
			colorClashWsApi.sendGameStart(socketRef.current);
		}
	}, [isConnected]);

	const sendGameChat = useCallback(
		(data: { message: string; username: string; id?: string }) => {
			if (socketRef.current && isConnected) {
				colorClashWsApi.sendGameChat(socketRef.current, data);
			}
		},
		[isConnected]
	);

	const sendPing = useCallback(() => {
		if (socketRef.current && isConnected) {
			colorClashWsApi.sendPing(socketRef.current);
		}
	}, [isConnected]);

	const onMessage = useCallback((callback: MessageListener) => {
		listenersRef.current.add(callback);
		return () => {
			listenersRef.current.delete(callback);
		};
	}, []);

	return {
		isConnected,
		isConnecting,
		sendDraw,
		sendGameStart,
		sendGameChat,
		sendPing,
		onMessage,
	};
}
