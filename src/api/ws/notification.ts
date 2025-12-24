import { client } from '../client';
type NotificationSocket = ReturnType<
	typeof client.api.ws.notifications.subscribe
>;
type NotificationClientMessage = Parameters<NotificationSocket['send']>[0];
export const notificationWsApi = {
	/**
	 * Establish WebSocket connection for notifications
	 */
	connect: (): NotificationSocket => {
		return client.api.ws.notifications.subscribe();
	},
	/**
	 * Mark a specific notification as read
	 */
	sendMarkAsRead: (socket: NotificationSocket, id: number) => {
		socket.send({ type: 'mark-read', id } as NotificationClientMessage);
	},
	/**
	 * Mark all notifications as read
	 */
	sendMarkAllAsRead: (socket: NotificationSocket) => {
		socket.send({ type: 'mark-all-read' } as NotificationClientMessage);
	},
	/**
	 * Clear all notifications
	 */
	sendClearAll: (socket: NotificationSocket) => {
		socket.send({ type: 'clear-all' } as NotificationClientMessage);
	},
};
