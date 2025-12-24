import { Elysia, t } from 'elysia';
import { notificationService } from '../services/notification';
import { auth } from '../utils/verify';

export const notificationRoutes = new Elysia({ prefix: '/notifications' })
	.use(auth)
	.get(
		'/',
		async ({ user }) => {
			if (!user) throw new Error('Unauthorized');
			const data = await notificationService.list(user.id.toString());
			return { success: true, data };
		},
		{
			detail: {
				tags: ['Notifications'],
				summary: 'Get user notifications',
			},
		}
	)
	.post(
		'/read',
		async ({ body, user }) => {
			if (!user) throw new Error('Unauthorized');
			const { id, all } = body;

			if (all) {
				await notificationService.markAllAsRead(user.id.toString());
			} else if (id) {
				await notificationService.markAsRead(id, user.id.toString());
			}

			return { success: true };
		},
		{
			body: t.Object({
				id: t.Optional(t.Number()),
				all: t.Optional(t.Boolean()),
			}),
			detail: {
				tags: ['Notifications'],
				summary: 'Mark notification(s) as read',
			},
		}
	)
	.delete(
		'/',
		async ({ user }) => {
			if (!user) throw new Error('Unauthorized');
			await notificationService.clearAll(user.id.toString());
			return { success: true };
		},
		{
			detail: {
				tags: ['Notifications'],
				summary: 'Clear all notifications',
			},
		}
	);
