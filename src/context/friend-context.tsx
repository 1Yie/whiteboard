import {
	createContext,
	useContext,
	useEffect,
	useState,
	useRef,
	type ReactNode,
} from 'react';
import { friendWsApi, type FriendSocket } from '../api/ws/friends';
import {
	friendApi,
	type Friend,
	type FriendRequest,
	type User,
} from '../api/friends-chat';
import { useAuth } from './auth-context';
import { toast } from 'sonner';

type FriendWsMessage =
	| {
			type: 'friends-data';
			friends: Friend[];
			requests: FriendRequest[];
	  }
	| {
			type: 'operation-result';
			success: boolean;
			message?: string;
	  }
	| {
			type: 'error';
			message?: string;
	  };

interface FriendContextType {
	friends: Friend[];
	friendRequests: FriendRequest[];
	isLoading: boolean;
	sendFriendRequest: (friendId: string) => Promise<boolean>;
	acceptFriendRequest: (friendId: string) => Promise<void>;
	rejectFriendRequest: (friendId: string) => Promise<void>;
	removeFriend: (friendId: string) => Promise<void>;
	searchUsers: (query: string) => Promise<User[]>;
	refreshFriends: () => Promise<void>;
	refreshFriendRequests: () => Promise<void>;
}

const FriendContext = createContext<FriendContextType | null>(null);

export function FriendProvider({ children }: { children: ReactNode }) {
	const { isLogged } = useAuth();
	const [friends, setFriends] = useState<Friend[]>([]);
	const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
	const [isLoading, setIsLoading] = useState(false);
	const [isConnected, setIsConnected] = useState(false);
	const socketRef = useRef<FriendSocket | null>(null);
	const pendingActions = useRef<((socket: FriendSocket) => void)[]>([]);

	console.log(
		'[FriendProvider] Rendered with isLogged:',
		isLogged,
		', friendRequests count:',
		friendRequests.length,
		', isConnected:',
		isConnected
	);

	useEffect(() => {
		if (!isLogged) return;

		console.log('[FriendProvider] Setting up WebSocket connection');
		let reconnectTimer: NodeJS.Timeout;
		let isUnmounting = false;

		const connect = () => {
			try {
				const ws = friendWsApi.connect();
				console.log('[FriendProvider] Created new WebSocket:', ws);
				socketRef.current = ws;
				console.log(
					'[FriendProvider] Set socketRef.current to:',
					socketRef.current
				);

				// Track connection state
				ws.on('open', () => {
					console.log('[FriendProvider] WebSocket opened and ready');
					setIsConnected(true);

					// Flush pending actions
					if (pendingActions.current.length > 0) {
						console.log(
							`[FriendProvider] Flushing ${pendingActions.current.length} pending actions`
						);
						while (pendingActions.current.length > 0) {
							const action = pendingActions.current.shift();
							try {
								action?.(ws);
							} catch (e) {
								console.error(
									'[FriendProvider] Failed to execute pending action:',
									e
								);
							}
						}
					}
				});

				ws.subscribe((event) => {
					let message = event.data;
					if (typeof message === 'string') {
						try {
							message = JSON.parse(message);
						} catch (e) {
							console.error('[FriendProvider] Failed to parse WS message:', e);
							return;
						}
					}

					console.log('[FriendProvider] Received WS message:', message);

					const msg = message as FriendWsMessage;

					if (msg.type === 'friends-data') {
						// 处理好友和请求数据
						const friendsWithDates = (msg.friends || []).map(
							(friend: Friend) => ({
								...friend,
								createdAt: new Date(friend.createdAt),
							})
						);
						const requestsWithDates = (msg.requests || []).map(
							(request: FriendRequest) => ({
								...request,
								createdAt: new Date(request.createdAt),
							})
						);

						console.log('[FriendProvider] Setting friends:', friendsWithDates);
						console.log(
							'[FriendProvider] Setting requests:',
							requestsWithDates
						);

						setFriends(friendsWithDates);
						setFriendRequests(requestsWithDates);
					} else if (msg.type === 'operation-result') {
						// 处理操作结果
						if (msg.success) {
							toast.success(msg.message || '操作成功');
						} else {
							toast.error(msg.message || '操作失败');
						}
					} else if (msg.type === 'error') {
						toast.error(msg.message || '发生错误');
					}
				});

				ws.on('close', () => {
					console.log('[FriendProvider] WebSocket closed');
					console.log(
						'[FriendProvider] Checking if this is the current socket:',
						ws === socketRef.current
					);

					// Only clear socketRef if this is the current connection
					if (socketRef.current === ws) {
						console.log('[FriendProvider] Setting socketRef.current to null');
						socketRef.current = null;
						setIsConnected(false);
						if (!isUnmounting) {
							console.log('[FriendProvider] Reconnecting in 3s...');
							reconnectTimer = setTimeout(connect, 3000);
						}
					} else {
						console.log(
							'[FriendProvider] Ignoring close event from old socket'
						);
					}
				});

				ws.on('error', (error) => {
					console.error('[FriendProvider] WebSocket error:', error);
				});
			} catch (error) {
				console.error('[FriendProvider] Failed to connect WebSocket:', error);
				if (!isUnmounting) {
					reconnectTimer = setTimeout(connect, 3000);
				}
			}
		};

		connect();

		return () => {
			isUnmounting = true;
			clearTimeout(reconnectTimer);
			setIsConnected(false);
			if (socketRef.current) {
				socketRef.current.close();
				socketRef.current = null;
			}
		};
	}, [isLogged]);

	const refreshFriends = async () => {
		if (socketRef.current?.ws.readyState === WebSocket.OPEN) {
			friendWsApi.requestRefresh(socketRef.current);
		} else {
			pendingActions.current.push((socket) => {
				friendWsApi.requestRefresh(socket);
			});
		}
	};

	const refreshFriendRequests = async () => {
		if (socketRef.current) {
			friendWsApi.requestRefresh(socketRef.current);
		}
	};

	const sendFriendRequest = async (friendId: string): Promise<boolean> => {
		setIsLoading(true);
		try {
			if (socketRef.current) {
				friendWsApi.sendFriendRequest(socketRef.current, friendId);
			} else {
				console.log(
					'[FriendProvider] Socket not connected, queueing sendFriendRequest'
				);
				pendingActions.current.push((socket) => {
					friendWsApi.sendFriendRequest(socket, friendId);
				});
			}
			return true;
		} catch (error) {
			console.error('[FriendProvider] Failed to send friend request:', error);
			toast.error('发送好友请求失败');
			return false;
		} finally {
			setIsLoading(false);
		}
	};

	const acceptFriendRequest = async (friendId: string) => {
		// Optimistic Update
		const request = friendRequests.find((r) => r.userId === friendId);
		if (request) {
			setFriendRequests((prev) => prev.filter((r) => r.userId !== friendId));
		}

		try {
			if (socketRef.current) {
				friendWsApi.acceptFriendRequest(socketRef.current, friendId);
			} else {
				console.log(
					'[FriendProvider] Socket not connected, queueing acceptFriendRequest'
				);
				pendingActions.current.push((socket) => {
					friendWsApi.acceptFriendRequest(socket, friendId);
				});
			}
		} catch (error) {
			console.error('[FriendProvider] Failed to accept friend request:', error);
			toast.error('接受好友请求失败');
			// Revert state on error
			if (request) {
				setFriendRequests((prev) => [...prev, request]);
			}
		}
	};

	const rejectFriendRequest = async (friendId: string) => {
		// Optimistic Update
		const request = friendRequests.find((r) => r.userId === friendId);
		if (request) {
			setFriendRequests((prev) => prev.filter((r) => r.userId !== friendId));
		}

		try {
			if (socketRef.current) {
				friendWsApi.rejectFriendRequest(socketRef.current, friendId);
			} else {
				console.log(
					'[FriendProvider] Socket not connected, queueing rejectFriendRequest'
				);
				pendingActions.current.push((socket) => {
					friendWsApi.rejectFriendRequest(socket, friendId);
				});
			}
		} catch (error) {
			console.error('[FriendProvider] Failed to reject friend request:', error);
			toast.error('拒绝好友请求失败');
			// Revert state on error by refreshing
			await refreshFriendRequests();
		}
	};

	const removeFriend = async (friendId: string) => {
		console.log('[removeFriend] Called with friendId:', friendId);
		console.log('[removeFriend] socketRef.current:', socketRef.current);
		console.log(
			'[removeFriend] socketRef.current?.ws.readyState:',
			socketRef.current?.ws.readyState
		);

		// Optimistic Update
		const friend = friends.find((f) => f.friendId === friendId);
		if (friend) {
			setFriends((prev) => prev.filter((f) => f.friendId !== friendId));
		}

		try {
			if (socketRef.current) {
				console.log('[removeFriend] Attempting to send via WebSocket...');
				try {
					friendWsApi.removeFriend(socketRef.current, friendId);
					console.log('[removeFriend] Send completed successfully');
				} catch (sendError) {
					console.error('[removeFriend] Send failed:', sendError);
					throw sendError;
				}
			} else {
				console.log(
					'[removeFriend] Socket not connected, queueing removeFriend'
				);
				pendingActions.current.push((socket) => {
					friendWsApi.removeFriend(socket, friendId);
				});
			}
		} catch (error) {
			console.error('[FriendProvider] Failed to remove friend:', error);
			toast.error('删除好友失败');
			// Revert state on error by refreshing
			await refreshFriends();
		}
	};

	const searchUsers = async (query: string): Promise<User[]> => {
		try {
			console.log('Calling searchUsers API with query:', query);
			const response = await friendApi.searchUsers(query);
			console.log('Raw API response:', response);
			const data = 'data' in response ? response.data : response;
			if (data && data.success) {
				return data.users || [];
			}
			return [];
		} catch (error) {
			console.error('Failed to search users:', error);
			return [];
		}
	};

	useEffect(() => {
		// WebSocket 会在连接时自动请求初始数据，不需要单独刷新
	}, [isLogged]);

	const value: FriendContextType = {
		friends,
		friendRequests,
		isLoading,
		sendFriendRequest,
		acceptFriendRequest,
		rejectFriendRequest,
		removeFriend,
		searchUsers,
		refreshFriends,
		refreshFriendRequests,
	};

	return (
		<FriendContext.Provider value={value}>{children}</FriendContext.Provider>
	);
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFriends() {
	const context = useContext(FriendContext);
	if (!context) {
		throw new Error('useFriends must be used within a FriendProvider');
	}
	return context;
}
