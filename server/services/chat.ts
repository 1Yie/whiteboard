import { db } from '../db';
import { messages, chatRooms, chatRoomMembers } from '../db/schema';
import { eq, and, or, desc, asc, isNull } from 'drizzle-orm';

export type MessageType = 'text' | 'image' | 'system';

// Storage for chat WebSocket connections
const chatConnections = new Map<string, Set<WebSocket>>();

export const chatService = {
	/**
	 * Register a user's WebSocket connection for chat
	 */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	registerConnection: (userId: string, ws: any) => {
		console.log(`Registering connection for user ${userId}`);
		if (!chatConnections.has(userId)) {
			chatConnections.set(userId, new Set());
		}
		chatConnections.get(userId)!.add(ws);
		console.log(
			`Total connections for user ${userId}: ${chatConnections.get(userId)!.size}`
		);
	},

	/**
	 * Remove a user's WebSocket connection for chat
	 */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	removeConnection: (userId: string, ws?: any) => {
		const connections = chatConnections.get(userId);
		if (connections && ws) {
			connections.delete(ws);
			if (connections.size === 0) {
				chatConnections.delete(userId);
			}
		} else if (connections) {
			chatConnections.delete(userId);
		}
	},

	/**
	 * Send a private message
	 */
	sendPrivateMessage: async (
		senderId: string,
		receiverId: string,
		content: string,
		type: MessageType = 'text'
	) => {
		try {
			console.log('发送私聊消息:', { senderId, receiverId, content, type });

			const [newMessage] = await db
				.insert(messages)
				.values({
					senderId,
					receiverId,
					content,
					type,
					isRead: false,
					createdAt: new Date(),
				})
				.returning();

			console.log('消息插入成功:', newMessage);

			// Send to receiver via WebSocket
			const receiverConnections = chatConnections.get(receiverId);

			if (receiverConnections) {
				const payload = JSON.stringify({
					type: 'private_message',
					data: newMessage,
				});
				for (const ws of receiverConnections) {
					if (ws.readyState === WebSocket.OPEN) {
						ws.send(payload);
					}
				}
			}

			// Also send to sender via WebSocket (so they see their own message immediately)
			// Only if sender is NOT user 2 (since we already sent to user 2 above if sender==user 2)
			// Actually just simpler: If senderId !== receiverId, send to sender.
			if (senderId !== receiverId) {
				const senderConnections = chatConnections.get(senderId);
				if (senderConnections) {
					const payload = JSON.stringify({
						type: 'private_message',
						data: newMessage,
					});
					for (const ws of senderConnections) {
						if (ws.readyState === WebSocket.OPEN) {
							ws.send(payload);
						}
					}
				}
			}

			return { success: true, message: newMessage };
		} catch (error) {
			console.error('发送私聊消息失败:', error);
			return { success: false, message: '发送消息失败' };
		}
	},

	/**
	 * Send a group message
	 */
	sendGroupMessage: async (
		senderId: string,
		roomId: string,
		content: string,
		type: MessageType = 'text'
	) => {
		try {
			const [newMessage] = await db
				.insert(messages)
				.values({
					senderId,
					roomId,
					content,
					type,
					isRead: false,
					createdAt: new Date(),
				})
				.returning();

			// Get all room members
			const members = await db
				.select({ userId: chatRoomMembers.userId })
				.from(chatRoomMembers)
				.where(eq(chatRoomMembers.roomId, roomId));

			// Send to all members except sender
			const memberIds = members
				.map((m) => m.userId)
				.filter((id) => id !== senderId);
			for (const memberId of memberIds) {
				const connections = chatConnections.get(memberId);
				if (connections) {
					const payload = JSON.stringify({
						type: 'group_message',
						data: newMessage,
					});
					for (const ws of connections) {
						if (ws.readyState === WebSocket.OPEN) {
							ws.send(payload);
						}
					}
				}
			}

			return { success: true, message: newMessage };
		} catch (error) {
			console.error('发送群聊消息失败:', error);
			return { success: false, message: '发送消息失败' };
		}
	},

	/**
	 * Get private messages between two users
	 */
	getPrivateMessages: async (
		userId: string,
		otherUserId: string,
		limit = 50,
		offset = 0
	) => {
		console.log('[chatService] getPrivateMessages called:', {
			userId,
			otherUserId,
			limit,
			offset,
		});
		try {
			const messageList = await db
				.select()
				.from(messages)
				.where(
					and(
						isNull(messages.roomId),
						or(
							and(
								eq(messages.senderId, userId),
								eq(messages.receiverId, otherUserId)
							),
							and(
								eq(messages.senderId, otherUserId),
								eq(messages.receiverId, userId)
							)
						)
					)
				)
				.orderBy(desc(messages.id))
				.limit(limit)
				.offset(offset);

			console.log('[chatService] getPrivateMessages result:', {
				count: messageList.length,
			});
			return { success: true, messages: messageList };
		} catch (error) {
			console.error('获取私聊消息失败:', error);
			return { success: false, message: '获取消息失败', messages: [] };
		}
	},

	/**
	 * Get group messages
	 */
	getGroupMessages: async (roomId: string, limit = 50, offset = 0) => {
		try {
			const messageList = await db
				.select()
				.from(messages)
				.where(eq(messages.roomId, roomId))
				.orderBy(asc(messages.createdAt))
				.limit(limit)
				.offset(offset);

			return { success: true, messages: messageList };
		} catch (error) {
			console.error('获取群聊消息失败:', error);
			return { success: false, message: '获取消息失败', messages: [] };
		}
	},

	/**
	 * Mark messages as read
	 */
	markAsRead: async (userId: string) => {
		try {
			await db
				.update(messages)
				.set({ isRead: true })
				.where(
					and(eq(messages.receiverId, userId), eq(messages.isRead, false))
				);

			return { success: true, message: '标记已读成功' };
		} catch (error) {
			console.error('标记消息已读失败:', error);
			return { success: false, message: '标记已读失败' };
		}
	},

	/**
	 * Mark private messages from a specific user as read
	 */
	markPrivateMessagesAsRead: async (userId: string, fromUserId: string) => {
		try {
			await db
				.update(messages)
				.set({ isRead: true })
				.where(
					and(
						eq(messages.receiverId, userId),
						eq(messages.senderId, fromUserId),
						eq(messages.isRead, false),
						isNull(messages.roomId)
					)
				);

			return { success: true, message: '标记已读成功' };
		} catch (error) {
			console.error('标记私聊消息已读失败:', error);
			return { success: false, message: '标记已读失败' };
		}
	},

	/**
	 * Get unread message count per friend
	 */
	getUnreadCountPerFriend: async (userId: string) => {
		try {
			const unreadMessages = await db
				.select({
					senderId: messages.senderId,
					count: messages.id,
				})
				.from(messages)
				.where(
					and(
						eq(messages.receiverId, userId),
						eq(messages.isRead, false),
						isNull(messages.roomId)
					)
				);

			// Group by senderId and count
			const counts: Record<string, number> = {};
			for (const msg of unreadMessages) {
				counts[msg.senderId] = (counts[msg.senderId] || 0) + 1;
			}

			return { success: true, counts };
		} catch (error) {
			console.error('获取未读消息数量失败:', error);
			return { success: false, counts: {} };
		}
	},

	/**
	 * Create a chat room
	 */
	createChatRoom: async (name: string, ownerId: string, isPrivate = false) => {
		try {
			const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

			await db.insert(chatRooms).values({
				id: roomId,
				name,
				ownerId,
				isPrivate,
			});

			// Add owner as member
			await db.insert(chatRoomMembers).values({
				roomId,
				userId: ownerId,
			});

			return { success: true, roomId };
		} catch (error) {
			console.error('创建聊天室失败:', error);
			return { success: false, message: '创建聊天室失败', roomId: '' };
		}
	},

	/**
	 * Join a chat room
	 */
	joinChatRoom: async (roomId: string, userId: string) => {
		try {
			// Check if already a member
			const existing = await db
				.select()
				.from(chatRoomMembers)
				.where(
					and(
						eq(chatRoomMembers.roomId, roomId),
						eq(chatRoomMembers.userId, userId)
					)
				)
				.limit(1);

			if (existing.length > 0) {
				return { success: false, message: '已经是房间成员' };
			}

			await db.insert(chatRoomMembers).values({
				roomId,
				userId,
			});

			return { success: true, message: '已加入聊天室' };
		} catch (error) {
			console.error('加入聊天室失败:', error);
			return { success: false, message: '加入聊天室失败' };
		}
	},

	/**
	 * Get user's chat rooms
	 */
	getUserChatRooms: async (userId: string) => {
		try {
			const rooms = await db
				.select({
					id: chatRooms.id,
					name: chatRooms.name,
					ownerId: chatRooms.ownerId,
					isPrivate: chatRooms.isPrivate,
					createdAt: chatRooms.createdAt,
				})
				.from(chatRooms)
				.innerJoin(chatRoomMembers, eq(chatRooms.id, chatRoomMembers.roomId))
				.where(eq(chatRoomMembers.userId, userId));

			return { success: true, rooms };
		} catch (error) {
			console.error('获取用户聊天室失败:', error);
			return { success: false, message: '获取聊天室失败', rooms: [] };
		}
	},
};
