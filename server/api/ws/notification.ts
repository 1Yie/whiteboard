import { Elysia, t } from 'elysia';
import { auth } from '../../utils/verify';
import { notificationService } from '../../services/notification';

export const notificationWsRoute = new Elysia()
	.use(auth)
	.ws('/ws/notifications', {
		body: t.Union([
			t.Object({ type: t.Literal('mark-read'), id: t.Number() }),
			t.Object({ type: t.Literal('mark-all-read') }),
			t.Object({ type: t.Literal('clear-all') }),
			t.Object({ type: t.Literal('ping') }),
		]),
		async open(ws) {
			const { user } = ws.data;
			if (!user) {
				ws.close();
				return;
			}
			console.log(`Notification WS connected: ${user.name} (${user.id})`);
			notificationService.registerConnection(
				user.id.toString(),
				ws as unknown as WebSocket
			);

			// Send initial notifications history
			try {
				const history = await notificationService.list(user.id.toString());
				ws.send({
					type: 'notification-history',
					data: history,
				});
			} catch (err) {
				console.error('Failed to send notification history:', err);
			}
		},

		async message(ws, message) {
			const { user } = ws.data;
			if (!user) return;
			const userId = user.id.toString();

			try {
				switch (message.type) {
					case 'mark-read':
						await notificationService.markAsRead(message.id, userId);
						break;
					case 'mark-all-read':
						await notificationService.markAllAsRead(userId);
						break;
					case 'clear-all':
						await notificationService.clearAll(userId);
						break;
					case 'ping':
						ws.send({ type: 'pong' });
						break;
				}
			} catch (error) {
				console.error('Notification WS processing error:', error);
			}
		},

		close(ws) {
			const { user } = ws.data;
			if (user) {
				console.log(`Notification WS disconnected: ${user.name} (${user.id})`);
				notificationService.removeConnection(
					user.id.toString(),
					ws as unknown as WebSocket
				);
			}
		},
	});
