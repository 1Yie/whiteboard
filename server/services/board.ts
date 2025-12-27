import { db } from '../db';
import { boardRooms, strokes, userStats, users } from '../db/schema';
import { eq, desc, sql } from 'drizzle-orm';
import { notificationService } from './notification';

export const boardService = {
	/**
	 * Get all board rooms
	 */
	async listRooms() {
		try {
			const allRooms = await db
				.select({
					id: boardRooms.id,
					name: boardRooms.name,
					ownerId: boardRooms.ownerId,
					isPrivate: boardRooms.isPrivate,
					// password: boardRooms.password,
					createdAt: boardRooms.createdAt,
					creatorName: users.username,
				})
				.from(boardRooms)
				.leftJoin(
					users,
					eq(sql`CAST(${boardRooms.ownerId} AS INTEGER)`, users.id)
				)
				.orderBy(desc(boardRooms.createdAt));
			return { success: true, data: allRooms };
		} catch (e) {
			console.error(e);
			return { success: false, error: '获取房间列表失败' };
		}
	},

	/**
	 * Create a new board room
	 */
	async createRoom(
		userId: string,
		name: string,
		isPrivate = false,
		password?: string
	) {
		const roomId = crypto.randomUUID();
		try {
			await db.insert(boardRooms).values({
				id: roomId,
				name,
				ownerId: userId,
				isPrivate,
				password: password || null,
				createdAt: new Date(),
			});

			// 发送创建成功通知
			await notificationService.send(
				userId,
				'房间创建成功',
				`您成功创建了房间: ${name}`,
				{
					type: 'success',
					category: 'board',
					link: `/room/whiteboard/${roomId}`,
					metadata: { roomId, roomName: name },
				}
			);

			return { success: true, roomId, name };
		} catch (e) {
			console.error(e);
			return { success: false, error: '创建房间失败' };
		}
	},

	/**
	 * Delete a board room
	 */
	async deleteRoom(roomId: string, userId: string) {
		const room = await db.query.boardRooms.findFirst({
			where: eq(boardRooms.id, roomId),
		});

		if (!room) throw new Error('房间不存在');
		if (room.ownerId !== userId) throw new Error('无权删除此房间');

		try {
			const roomName = room.name;
			await db.transaction(async (tx) => {
				await tx.delete(strokes).where(eq(strokes.roomId, roomId));
				await tx.delete(boardRooms).where(eq(boardRooms.id, roomId));
			});

			// 发送删除成功通知
			await notificationService.send(
				userId,
				'房间删除成功',
				`您成功删除了房间: ${roomName}`,
				{
					type: 'info',
					category: 'board',
					metadata: { roomId, roomName },
				}
			);

			return { success: true };
		} catch (e) {
			console.error(e);
			return { success: false, error: '删除房间失败' };
		}
	},

	/**
	 * Get a specific room by ID
	 */
	async getRoom(roomId: string) {
		try {
			const room = await db.query.boardRooms.findFirst({
				where: eq(boardRooms.id, roomId),
			});

			if (!room) {
				return { success: false, error: '房间不存在' };
			}

			return { success: true, room };
		} catch (e) {
			console.error(e);
			return { success: false, error: '获取房间失败' };
		}
	},

	/**
	 * Join a board room (verify password if private)
	 */
	async joinRoom(roomId: string, password?: string) {
		try {
			const room = await db.query.boardRooms.findFirst({
				where: eq(boardRooms.id, roomId),
			});

			if (!room) {
				return { success: false, error: '房间不存在' };
			}

			if (room.isPrivate) {
				if (!password || room.password !== password) {
					return { success: false, error: '密码错误' };
				}
			}

			return { success: true, room };
		} catch (e) {
			console.error(e);
			return { success: false, error: '加入房间失败' };
		}
	},

	/**
	 * Get user statistics
	 */
	async getUserStats(userId: string) {
		try {
			const stats = await db
				.select()
				.from(userStats)
				.where(eq(userStats.userId, userId))
				.limit(1);

			if (stats.length > 0) {
				const stat = stats[0]!;
				return {
					success: true,
					data: {
						totalStrokes: stat.totalStrokes || 0,
						todayStrokes: stat.todayStrokes || 0,
						totalPixels: stat.totalPixels || 0,
						todayPixels: stat.todayPixels || 0,
					},
				};
			} else {
				// 如果没有统计记录，返回默认值
				return {
					success: true,
					data: {
						totalStrokes: 0,
						todayStrokes: 0,
						totalPixels: 0,
						todayPixels: 0,
					},
				};
			}
		} catch (e) {
			console.error('获取统计数据失败:', e);
			return { success: false, error: '获取统计数据失败' };
		}
	},
};
