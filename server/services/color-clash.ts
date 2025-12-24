import { db } from '../db';
import { colorClashRooms, colorClashPlayers } from '../db/schema';
import { eq, and, sql, inArray } from 'drizzle-orm';
import { notificationService } from './notification';

/**
 * Generate unique room ID
 */
async function generateRoomId(): Promise<string> {
	let roomId = '';
	let isUnique = false;

	while (!isUnique) {
		roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
		const existingRoom = await db
			.select()
			.from(colorClashRooms)
			.where(eq(colorClashRooms.id, roomId))
			.limit(1);
		isUnique = existingRoom.length === 0;
	}

	return roomId;
}

/**
 * Generate random color
 */
function generateRandomColor(): string {
	const colors = [
		'rgb(255, 0, 0)', // 红
		'rgb(0, 255, 0)', // 绿
		'rgb(0, 0, 255)', // 蓝
		'rgb(255, 255, 0)', // 黄
		'rgb(255, 0, 255)', // 紫
		'rgb(0, 255, 255)', // 青
		'rgb(255, 165, 0)', // 橙
		'rgb(128, 0, 128)', // 深紫
		'rgb(0, 128, 0)', // 深绿
		'rgb(128, 128, 0)', // 橄榄
	];

	const color = colors[Math.floor(Math.random() * colors.length)];
	return color!;
}

export const colorClashService = {
	/**
	 * Get room list
	 */
	async listRooms() {
		try {
			const rooms = await db
				.select({
					id: colorClashRooms.id,
					name: colorClashRooms.name,
					ownerId: colorClashRooms.ownerId,
					ownerName: colorClashRooms.ownerName,
					maxPlayers: colorClashRooms.maxPlayers,
					currentPlayers: sql<number>`COUNT(${colorClashPlayers.id})`,
					gameTime: colorClashRooms.gameTime,
					canvasWidth: colorClashRooms.canvasWidth,
					canvasHeight: colorClashRooms.canvasHeight,
					isPrivate: colorClashRooms.isPrivate,
					status: colorClashRooms.status,
					createdAt: colorClashRooms.createdAt,
				})
				.from(colorClashRooms)
				.leftJoin(
					colorClashPlayers,
					and(
						eq(colorClashRooms.id, colorClashPlayers.roomId),
						eq(colorClashPlayers.isConnected, true)
					)
				)
				.where(inArray(colorClashRooms.status, ['waiting', 'playing']))
				.groupBy(colorClashRooms.id)
				.orderBy(sql`${colorClashRooms.createdAt} DESC`);

			return {
				success: true,
				data: rooms.map((room) => ({
					...room,
					createdAt: (() => {
						try {
							return room.createdAt
								? new Date(room.createdAt).toISOString()
								: null;
						} catch {
							return null;
						}
					})(),
				})),
			};
		} catch (error) {
			console.error('获取颜色对抗房间列表失败:', error);
			return {
				success: false,
				error: { message: '获取房间列表失败' },
			};
		}
	},

	/**
	 * Create room
	 */
	async createRoom(
		userId: string,
		userName: string,
		name: string,
		maxPlayers: number,
		gameTime: number,
		canvasWidth: number,
		canvasHeight: number,
		isPrivate: boolean,
		password?: string
	) {
		try {
			const roomId = await generateRoomId();

			const [room] = await db
				.insert(colorClashRooms)
				.values({
					id: roomId,
					name,
					ownerId: userId,
					ownerName: userName,
					maxPlayers,
					gameTime,
					canvasWidth,
					canvasHeight,
					isPrivate,
					password: isPrivate ? password : null,
					status: 'waiting',
				})
				.returning();

			await notificationService.send(
				userId,
				'房间创建成功',
				`您成功创建了房间: ${name}`,
				{
					type: 'success',
					category: 'color_clash',
					link: `/room/color-clash/${roomId}`,
					metadata: { roomId, roomName: name },
				}
			);

			return {
				success: true,
				data: room,
			};
		} catch (error) {
			console.error('创建颜色对抗房间失败:', error);
			return {
				success: false,
				error: { message: '创建房间失败' },
			};
		}
	},

	/**
	 * Join room
	 */
	async joinRoom(
		roomId: string,
		userId: string,
		userName: string,
		password?: string
	) {
		try {
			// Get room info
			const [room] = await db
				.select()
				.from(colorClashRooms)
				.where(eq(colorClashRooms.id, roomId));

			if (!room) {
				return {
					success: false,
					error: { message: '房间不存在' },
				};
			}

			if (room.status !== 'waiting') {
				return {
					success: false,
					error: { message: '房间已开始游戏' },
				};
			}

			// Check password
			if (room.isPrivate && room.password !== password) {
				return {
					success: false,
					error: { message: '密码错误' },
				};
			}

			// Check if room is full
			const playerCount = await db
				.select({ count: sql<number>`COUNT(*)` })
				.from(colorClashPlayers)
				.where(eq(colorClashPlayers.roomId, roomId));

			if (playerCount[0] && playerCount[0].count >= room.maxPlayers) {
				return {
					success: false,
					error: { message: '房间已满' },
				};
			}

			// If room is empty, first player becomes owner
			if (playerCount[0] && playerCount[0].count === 0) {
				await db
					.update(colorClashRooms)
					.set({
						ownerId: userId,
						ownerName: userName,
					})
					.where(eq(colorClashRooms.id, roomId));
			}

			// Check if player already in room
			const [existingPlayer] = await db
				.select()
				.from(colorClashPlayers)
				.where(
					and(
						eq(colorClashPlayers.roomId, roomId),
						eq(colorClashPlayers.userId, userId)
					)
				);

			if (existingPlayer) {
				return {
					success: true,
					data: {
						room,
						player: existingPlayer,
					},
				};
			}

			// Join room (wait for WebSocket to set isConnected)
			const [player] = await db
				.insert(colorClashPlayers)
				.values({
					roomId,
					userId,
					username: userName,
					color: generateRandomColor(),
					score: 0,
					isConnected: false,
				})
				.returning();

			const updatedRoom =
				playerCount[0] && playerCount[0].count === 0
					? { ...room, ownerId: userId, ownerName: userName }
					: room;

			return {
				success: true,
				data: {
					room: updatedRoom,
					player,
				},
			};
		} catch (error) {
			console.error('加入颜色对抗房间失败:', error);
			return {
				success: false,
				error: { message: '加入房间失败' },
			};
		}
	},

	/**
	 * Get room details
	 */
	async getRoomDetails(roomId: string) {
		try {
			const [room] = await db
				.select()
				.from(colorClashRooms)
				.where(eq(colorClashRooms.id, roomId));

			if (!room) {
				return {
					success: false,
					error: { message: '房间不存在' },
				};
			}

			const players = await db
				.select()
				.from(colorClashPlayers)
				.where(eq(colorClashPlayers.roomId, roomId));

			return {
				success: true,
				data: { room, players },
			};
		} catch (error) {
			console.error('获取颜色对抗房间详情失败:', error);
			return {
				success: false,
				error: { message: '获取房间详情失败' },
			};
		}
	},

	/**
	 * Leave room
	 */
	async leaveRoom(roomId: string, userId: string) {
		try {
			// Delete player
			await db
				.delete(colorClashPlayers)
				.where(
					and(
						eq(colorClashPlayers.roomId, roomId),
						eq(colorClashPlayers.userId, userId)
					)
				);

			await notificationService.send(
				userId,
				'离开房间',
				`您已离开颜色对抗房间`,
				{
					type: 'info',
					category: 'color_clash',
					metadata: { roomId },
				}
			);

			// Check if room is empty, if so delete room
			const playerCount = await db
				.select({ count: sql<number>`COUNT(*)` })
				.from(colorClashPlayers)
				.where(eq(colorClashPlayers.roomId, roomId));

			if (playerCount[0] && playerCount[0].count === 0) {
				await db.delete(colorClashRooms).where(eq(colorClashRooms.id, roomId));
			}

			return {
				success: true,
			};
		} catch (error) {
			console.error('离开颜色对抗房间失败:', error);
			return {
				success: false,
				error: { message: '离开房间失败' },
			};
		}
	},
};
