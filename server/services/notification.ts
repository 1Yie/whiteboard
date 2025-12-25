import { db } from '../db';
import { notifications } from '../db/schema';
import { eq, desc, and } from 'drizzle-orm';

export type NotificationType = 'info' | 'success' | 'warning' | 'error';
export type NotificationCategory =
	| 'system'
	| 'board'
	| 'guess_draw'
	| 'color_clash'
	| 'friend_request';

// Storage for user WebSocket connections (supports multiple devices/tabs)
const userConnections = new Map<string, Set<WebSocket>>();

export const notificationService = {
	/**
	 * Register a user's WebSocket connection
	 */
	registerConnection: (userId: string, ws: WebSocket) => {
		if (!userConnections.has(userId)) {
			userConnections.set(userId, new Set());
		}
		userConnections.get(userId)!.add(ws);
	},

	/**
	 * Remove a user's WebSocket connection
	 */
	removeConnection: (userId: string, ws?: WebSocket) => {
		const connections = userConnections.get(userId);
		if (connections && ws) {
			connections.delete(ws);
			if (connections.size === 0) {
				userConnections.delete(userId);
			}
		} else if (connections) {
			// Fallback clear all if specific ws not provided (careful here, but usually we have ref)
			// Ideally we always pass ws. For now if no ws passed, maybe don't delete all to be safe?
			// But the previous API was removeConnection(userId).
			// We should update the signature if possible or clear all.
			// Let's clear all if no ws provided, assuming logout.
			userConnections.delete(userId);
		}
	},

	/**
	 * Send a notification to a specific user
	 */
	send: async (
		userId: string,
		title: string,
		content: string,
		options: {
			type?: NotificationType;
			category?: NotificationCategory;
			link?: string;
			metadata?: Record<string, string>;
		} = {}
	) => {
		try {
			const [newNotification] = await db
				.insert(notifications)
				.values({
					userId,
					title,
					content,
					type: options.type || 'info',
					category: options.category || 'system',
					link: options.link,
					metadata: options.metadata
						? JSON.stringify(options.metadata)
						: undefined,
					isRead: false,
					createdAt: new Date(),
				})
				.returning();

			// Send via WebSocket to ALL connected clients for this user
			const connections = userConnections.get(userId);
			if (connections) {
				const payload = JSON.stringify({
					type: 'notification',
					data: newNotification,
				});
				for (const ws of connections) {
					if (ws.readyState === WebSocket.OPEN) {
						ws.send(payload);
					}
				}
			}

			return true;
		} catch (error) {
			console.error('Failed to send notification:', error);
			return false;
		}
	},

	/**
	 * Broadcast a notification to multiple users
	 */
	broadcast: async (
		userIds: string[],
		title: string,
		content: string,
		options: {
			type?: NotificationType;
			category?: NotificationCategory;
			link?: string;
			metadata?: Record<string, string>;
		} = {}
	) => {
		try {
			// This could be optimized with a batch insert if supported/needed
			await Promise.all(
				userIds.map((userId) =>
					notificationService.send(userId, title, content, options)
				)
			);
			return true;
		} catch (error) {
			console.error('Failed to broadcast notification:', error);
			return false;
		}
	},

	/**
	 * Get notifications for a user
	 */
	list: async (userId: string, limit = 50, offset = 0) => {
		return await db
			.select()
			.from(notifications)
			.where(eq(notifications.userId, userId))
			.orderBy(desc(notifications.createdAt))
			.limit(limit)
			.offset(offset);
	},

	/**
	 * Mark notification as read
	 */
	markAsRead: async (id: number, userId: string) => {
		await db
			.update(notifications)
			.set({ isRead: true })
			.where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
	},

	/**
	 * Mark all notifications as read for a user
	 */
	markAllAsRead: async (userId: string) => {
		await db
			.update(notifications)
			.set({ isRead: true })
			.where(eq(notifications.userId, userId));
	},

	/**
	 * Delete all notifications for a user
	 */
	clearAll: async (userId: string) => {
		await db.delete(notifications).where(eq(notifications.userId, userId));
	},
};
