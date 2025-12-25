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

			// 创建房间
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
				`'房间创建成功', "${name}" 已创建`,
				{
					type: 'success',
					category: 'color_clash',
					link: `/room/color-clash/${roomId}`,
					metadata: { roomId },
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
			// 获取房间信息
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

			// 检查密码
			if (room.isPrivate && room.password !== password) {
				return {
					success: false,
					error: { message: '密码错误' },
				};
			}

			// 检查房间是否已满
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

			// 如果房间没人，第一个加入的玩家成为房主
			if (playerCount[0] && playerCount[0].count === 0) {
				await db
					.update(colorClashRooms)
					.set({
						ownerId: userId,
						ownerName: userName,
					})
					.where(eq(colorClashRooms.id, roomId));
			}

			// 检查玩家是否已在房间中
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

			// 加入房间 (先不设置 isConnected = true，等待 WebSocket 连接)
			const [player] = await db
				.insert(colorClashPlayers)
				.values({
					roomId,
					userId,
					username: userName,
					color: generateRandomColor(),
					score: 0,
					isConnected: false, // 等待 WebSocket 连接时设置为 true
				})
				.returning();

			await notificationService.send(
				userId,
				'加入房间成功',
				`您已加入颜色对抗房间 "${room.name}"`,
				{
					type: 'success',
					category: 'color_clash',
					metadata: { roomId },
				}
			);

			return {
				success: true,
				data: {
					room: {
						...room,
						ownerId:
							playerCount[0] && playerCount[0].count === 0
								? userId
								: room.ownerId,
						ownerName:
							playerCount[0] && playerCount[0].count === 0
								? userName
								: room.ownerName,
					},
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
			// 获取房间信息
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

			// 获取房间玩家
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
			// 删除玩家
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

			// 检查房间是否还有玩家，如果没有则删除房间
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
