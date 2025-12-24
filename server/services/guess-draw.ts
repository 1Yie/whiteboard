import { db } from '../db';
import {
	guessDrawRooms,
	guessDrawPlayers,
	guessDrawUsedWords,
} from '../db/schema';
import { eq, and, desc } from 'drizzle-orm';
import { type GameState } from '../types';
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
			.from(guessDrawRooms)
			.where(eq(guessDrawRooms.id, roomId))
			.limit(1);
		isUnique = existingRoom.length === 0;
	}

	return roomId;
}

export const guessDrawApiService = {
	/**
	 * Get game state from database
	 */
	async getGameState(roomId: string): Promise<GameState | null> {
		try {
			const room = await db
				.select()
				.from(guessDrawRooms)
				.where(eq(guessDrawRooms.id, roomId))
				.limit(1);

			if (room.length === 0) return null;

			const dbRoom = room[0]!;
			const players = await db
				.select()
				.from(guessDrawPlayers)
				.where(eq(guessDrawPlayers.roomId, roomId));

			const usedWords = await db
				.select()
				.from(guessDrawUsedWords)
				.where(eq(guessDrawUsedWords.roomId, roomId));

			return {
				mode: 'guess-draw',
				isActive: dbRoom.status === 'playing',
				currentRound: dbRoom.currentRound,
				totalRounds: dbRoom.totalRounds,
				currentDrawer: dbRoom.currentDrawerId,
				currentWord: dbRoom.currentWord,
				wordHint: dbRoom.wordHint,
				roundStartTime: dbRoom.roundStartTime
					? new Date(dbRoom.roundStartTime).getTime()
					: null,
				roundTimeLimit: dbRoom.roundTimeLimit,
				players: players.map((p) => ({
					userId: p.userId,
					username: p.username,
					score: p.score,
					hasGuessed: Boolean(p.hasGuessed),
					isDrawing: Boolean(p.isDrawing),
				})),
				usedWords: usedWords.map((w) => w.word),
			};
		} catch (error) {
			console.error('Error getting game state:', error);
			return null;
		}
	},

	/**
	 * Create game room
	 */
	async createGameRoom(
		ownerId: string,
		ownerName: string,
		totalRounds: number = 3,
		roundTimeLimit: number = 60,
		roomName?: string,
		isPrivate: boolean = false,
		password?: string
	): Promise<{ roomId: string; gameState: GameState }> {
		try {
			const roomId = await generateRoomId();

			await db.insert(guessDrawRooms).values({
				id: roomId,
				name: roomName || roomId,
				ownerId,
				ownerName,
				totalRounds,
				roundTimeLimit,
				isPrivate,
				password: isPrivate ? password : undefined,
				status: 'waiting',
				currentRound: 0,
				currentPlayers: 1,
			});

			await db.insert(guessDrawPlayers).values({
				roomId,
				userId: ownerId,
				username: ownerName,
				score: 0,
				hasGuessed: false,
				isDrawing: false,
			});

			const gameState: GameState = {
				mode: 'guess-draw',
				isActive: false,
				currentRound: 0,
				totalRounds,
				currentDrawer: null,
				currentWord: null,
				wordHint: null,
				roundStartTime: null,
				roundTimeLimit,
				players: [
					{
						userId: ownerId,
						username: ownerName,
						score: 0,
						hasGuessed: false,
						isDrawing: false,
					},
				],
				usedWords: [],
			};

			await notificationService.send(
				ownerId,
				'房间创建成功',
				`您成功创建了房间: ${roomName || roomId}`,
				{
					type: 'success',
					category: 'guess_draw',
					link: `/room/guess-draw/${roomId}`,
					metadata: { roomId, roomName: roomName || roomId },
				}
			);

			return { roomId, gameState };
		} catch (error) {
			console.error('Error creating game room:', error);
			throw error;
		}
	},

	/**
	 * Update game state
	 */
	async updateGameState(
		roomId: string,
		gameState: Partial<GameState>
	): Promise<void> {
		try {
			const updateData: Partial<typeof guessDrawRooms.$inferInsert> = {};

			if (gameState.isActive !== undefined) {
				updateData.status = gameState.isActive ? 'playing' : 'waiting';
			}
			if (gameState.currentRound !== undefined) {
				updateData.currentRound = gameState.currentRound;
			}
			if (gameState.totalRounds !== undefined) {
				updateData.totalRounds = gameState.totalRounds;
			}
			if (gameState.currentDrawer !== undefined) {
				updateData.currentDrawerId = gameState.currentDrawer;
			}
			if (gameState.currentWord !== undefined) {
				updateData.currentWord = gameState.currentWord;
			}
			if (gameState.wordHint !== undefined) {
				updateData.wordHint = gameState.wordHint;
			}
			if (gameState.roundStartTime !== undefined) {
				updateData.roundStartTime = gameState.roundStartTime
					? new Date(gameState.roundStartTime)
					: null;
			}
			if (gameState.roundTimeLimit !== undefined) {
				updateData.roundTimeLimit = gameState.roundTimeLimit;
			}

			if (Object.keys(updateData).length > 0) {
				await db
					.update(guessDrawRooms)
					.set(updateData)
					.where(eq(guessDrawRooms.id, roomId));
			}

			if (gameState.players) {
				for (const player of gameState.players) {
					await db
						.update(guessDrawPlayers)
						.set({
							score: player.score,
							hasGuessed: player.hasGuessed,
							isDrawing: player.isDrawing,
						})
						.where(
							and(
								eq(guessDrawPlayers.roomId, roomId),
								eq(guessDrawPlayers.userId, player.userId)
							)
						);
				}
			}

			if (gameState.usedWords) {
				await db
					.delete(guessDrawUsedWords)
					.where(eq(guessDrawUsedWords.roomId, roomId));

				if (gameState.usedWords.length > 0) {
					await db.insert(guessDrawUsedWords).values(
						gameState.usedWords.map((word) => ({
							roomId,
							word,
						}))
					);
				}
			}
		} catch (error) {
			console.error('Error updating game state:', error);
			throw error;
		}
	},

	/**
	 * Add player to room
	 */
	async addPlayerToRoom(
		roomId: string,
		userId: string,
		username: string
	): Promise<void> {
		try {
			const existing = await db
				.select()
				.from(guessDrawPlayers)
				.where(
					and(
						eq(guessDrawPlayers.roomId, roomId),
						eq(guessDrawPlayers.userId, userId)
					)
				)
				.limit(1);

			if (existing.length === 0) {
				await db.insert(guessDrawPlayers).values({
					roomId,
					userId,
					username,
					score: 0,
					hasGuessed: false,
					isDrawing: false,
				});
			}
		} catch (error) {
			console.error('Error adding player to room:', error);
			throw error;
		}
	},

	/**
	 * List all rooms
	 */
	async listRooms() {
		try {
			const dbRooms = await db
				.select()
				.from(guessDrawRooms)
				.orderBy(desc(guessDrawRooms.createdAt));

			const rooms = await Promise.all(
				dbRooms.map(async (dbRoom) => {
					const players = await db
						.select()
						.from(guessDrawPlayers)
						.where(eq(guessDrawPlayers.roomId, dbRoom.id));

					const currentPlayers = players.length;

					let createdAt: string;
					try {
						if (
							dbRoom.createdAt instanceof Date &&
							!isNaN(dbRoom.createdAt.getTime())
						) {
							createdAt = dbRoom.createdAt.toISOString();
						} else if (typeof dbRoom.createdAt === 'string') {
							const date = new Date(dbRoom.createdAt);
							createdAt = !isNaN(date.getTime())
								? date.toISOString()
								: new Date().toISOString();
						} else {
							createdAt = new Date().toISOString();
						}
					} catch {
						createdAt = new Date().toISOString();
					}

					return {
						id: dbRoom.id,
						name: dbRoom.name || dbRoom.id,
						ownerId: dbRoom.ownerId,
						ownerName: dbRoom.ownerName,
						maxPlayers: dbRoom.maxPlayers || 8,
						currentPlayers,
						rounds: dbRoom.totalRounds || 3,
						roundTime: dbRoom.roundTimeLimit || 60,
						isPrivate: Boolean(dbRoom.isPrivate),
						status: (dbRoom.status === 'playing' ? 'playing' : 'waiting') as
							| 'waiting'
							| 'playing'
							| 'finished',
						createdAt,
					};
				})
			);

			const validRooms = rooms.filter(
				(room): room is NonNullable<typeof room> => room !== null
			);

			return {
				success: true,
				data: {
					rooms: validRooms,
					count: validRooms.length,
				},
			};
		} catch (error) {
			console.error('获取房间列表失败:', error);
			return {
				success: false,
				message: '获取房间列表失败',
				data: {
					rooms: [],
					count: 0,
				},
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
		const room = await db
			.select()
			.from(guessDrawRooms)
			.where(eq(guessDrawRooms.id, roomId))
			.limit(1);

		if (room.length === 0) {
			return { success: false, message: '房间不存在', status: 404 };
		}

		const dbRoom = room[0]!;

		if (dbRoom.isPrivate && (!password || password !== dbRoom.password)) {
			return { success: false, message: '密码错误', status: 403 };
		}

		const gameState = await this.getGameState(roomId);
		if (!gameState) {
			return { success: false, message: '房间不存在', status: 404 };
		}

		// If room is empty, first player becomes owner
		if (gameState.players.length === 0) {
			await db
				.update(guessDrawRooms)
				.set({ ownerId: userId, ownerName: userName })
				.where(eq(guessDrawRooms.id, roomId));
			dbRoom.ownerId = userId;
			dbRoom.ownerName = userName;
		}

		const existingPlayer = gameState.players.find((p) => p.userId === userId);
		if (existingPlayer) {
			return {
				success: true,
				message: '已成功加入房间',
				data: { roomId, gameState },
				status: 200,
			};
		}

		await this.addPlayerToRoom(roomId, userId, userName);
		gameState.players.push({
			userId,
			username: userName,
			score: 0,
			hasGuessed: false,
			isDrawing: false,
		});

		return {
			success: true,
			message: '已成功加入房间',
			data: { roomId, gameState },
			status: 200,
		};
	},
};
