import {
	createContext,
	useContext,
	useState,
	useCallback,
	useEffect,
	useRef,
	type ReactNode,
} from 'react';
import { client } from '@/api/client';
import { notificationWsApi } from '@/api/ws/notification';
// Using any temporarily if server types aren't fully propagated yet
// In a perfect world we import { Notification } from server/db/schema but we can define a local shape
// In a perfect world we import { Notification } from server/db/schema but we can define a local shape

export type NotificationType = 'info' | 'success' | 'warning' | 'error';
export type NotificationCategory =
	| 'system'
	| 'board'
	| 'guess_draw'
	| 'color_clash'
	| 'friend_request';

export interface Notification {
	id: number;
	userId: string;
	title: string;
	content: string;
	type: NotificationType;
	category: NotificationCategory;
	link?: string;
	metadata?: string; // JSON string
	isRead: boolean;
	createdAt: string | Date;
}

interface NotificationContextType {
	notifications: Notification[];
	unreadCount: number;
	isLoading: boolean;
	fetchNotifications: () => Promise<void>;
	markAsRead: (id: number) => Promise<void>;
	markAllAsRead: () => Promise<void>;
	clearAll: () => Promise<void>;
}

type ServerMessage =
	| { type: 'notification'; data: Notification }
	| { type: 'notification-history'; data: Notification[] }
	| { type: 'pong' }
	| { type: 'error'; message: string };

function isServerMessage(msg: unknown): msg is ServerMessage {
	if (typeof msg !== 'object' || msg === null) return false;
	const m = msg as Record<string, unknown>;
	return (
		'type' in m &&
		typeof m.type === 'string' &&
		(m.type === 'notification' ||
			m.type === 'notification-history' ||
			m.type === 'pong' ||
			m.type === 'error')
	);
}

const NotificationContext = createContext<NotificationContextType | undefined>(
	undefined
);

export function NotificationProvider({ children }: { children: ReactNode }) {
	const [notifications, setNotifications] = useState<Notification[]>([]);
	const [isLoading, setIsLoading] = useState(false);

	const fetchNotifications = useCallback(async () => {
		// Deprecated: Fetching is now handled via WebSocket 'notification-history'
		// Keeping this no-op to satisfy potential interface consumers or easy fallback restoration
		console.warn('fetchNotifications called but WS sync is active');
	}, []);

	const socketRef = useRef<ReturnType<typeof notificationWsApi.connect> | null>(
		null
	);

	// WebSocket Connection
	useEffect(() => {
		let reconnectTimer: NodeJS.Timeout;
		let isUnmounting = false;

		const connect = () => {
			if (isUnmounting) return;

			// Use the established API pattern
			const ws = notificationWsApi.connect();
			socketRef.current = ws;

			ws.on('open', () => {
				console.log('Notification WS connected');
				// Reset any error state if needed
			});

			ws.subscribe((event) => {
				let message = event.data;
				// Handle potential string data (manual stringify from server)
				if (typeof message === 'string') {
					try {
						message = JSON.parse(message);
					} catch (e) {
						console.error('Failed to parse WS message:', e);
						return;
					}
				}

				if (isServerMessage(message)) {
					if (message.type === 'notification') {
						setNotifications((prev) => [message.data, ...prev]);
					} else if (message.type === 'notification-history') {
						setNotifications(message.data);
						setIsLoading(false);
					}
				}
			});

			ws.on('close', () => {
				console.log('Notification WS closed');
				socketRef.current = null;
				if (!isUnmounting) {
					console.log('Reconnecting notification WS in 3s...');
					reconnectTimer = setTimeout(connect, 3000);
				}
			});
		};

		connect();

		return () => {
			isUnmounting = true;
			clearTimeout(reconnectTimer);
			if (socketRef.current) {
				socketRef.current.close();
				socketRef.current = null;
			}
		};
	}, []);

	const markAsRead = async (id: number) => {
		try {
			// Optimistic update
			setNotifications((prev) =>
				prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
			);

			// Send via WS if connected, otherwise fallback to HTTP
			if (socketRef.current) {
				notificationWsApi.sendMarkAsRead(socketRef.current, id);
			} else {
				await client.api.notifications.read.post({ id });
			}
		} catch (err) {
			console.error('Failed to mark notification as read:', err);
		}
	};

	const markAllAsRead = async () => {
		try {
			setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

			if (socketRef.current) {
				notificationWsApi.sendMarkAllAsRead(socketRef.current);
			} else {
				await client.api.notifications.read.post({ all: true });
			}
		} catch (err) {
			console.error('Failed to mark all as read:', err);
		}
	};

	const clearAll = async () => {
		try {
			setNotifications([]);

			if (socketRef.current) {
				notificationWsApi.sendClearAll(socketRef.current);
			} else {
				await client.api.notifications.delete();
			}
		} catch (err) {
			console.error('Failed to clear notifications:', err);
			fetchNotifications(); // Sync back on error
		}
	};

	const unreadCount = notifications.filter((n) => !n.isRead).length;

	return (
		<NotificationContext.Provider
			value={{
				notifications,
				unreadCount,
				isLoading,
				fetchNotifications,
				markAsRead,
				markAllAsRead,
				clearAll,
			}}
		>
			{children}
		</NotificationContext.Provider>
	);
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNotifications() {
	const context = useContext(NotificationContext);
	if (context === undefined) {
		throw new Error(
			'useNotifications must be used within a NotificationProvider'
		);
	}
	return context;
}
