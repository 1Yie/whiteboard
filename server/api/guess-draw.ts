import { Elysia, t } from 'elysia';
import { auth } from '../utils/verify';
import { guessDrawApiService } from '../services/guess-draw';
import { WORD_LIBRARY } from '../types';

export const guessDrawRoutes = new Elysia({ prefix: '/guess-draw' })
	.use(auth)

	// 获取词库
	.get('/words', () => {
		const words = WORD_LIBRARY.map((entry) => entry.word);
		return {
			success: true,
			data: {
				words,
				count: words.length,
			},
		};
	})

	// 获取房间列表
	.get('/rooms', async () => {
		return await guessDrawApiService.listRooms();
	})

	// 创建新游戏房间
	.post(
		'/rooms',
		async ({ body, set, user }) => {
			if (!user) {
				set.status = 401;
				return {
					success: false,
					message: '未授权访问',
				};
			}

			const {
				totalRounds = 3,
				roundTimeLimit = 60,
				roomName,
				isPrivate = false,
				password,
			} = body;

			const { roomId, gameState } = await guessDrawApiService.createGameRoom(
				user.id.toString(),
				user.name,
				totalRounds,
				roundTimeLimit,
				roomName,
				isPrivate,
				password
			);

			return {
				success: true,
				data: {
					roomId,
					gameState,
				},
			};
		},
		{
			body: t.Object({
				totalRounds: t.Optional(t.Number()),
				roundTimeLimit: t.Optional(t.Number()),
				roomName: t.Optional(t.String()),
				isPrivate: t.Optional(t.Boolean()),
				password: t.Optional(t.String()),
			}),
		}
	)

	// 加入游戏房间
	.post(
		'/:roomId/join',
		async ({ params, body, set, user }) => {
			if (!user) {
				set.status = 401;
				return {
					success: false,
					message: '未授权访问',
				};
			}

			const { roomId } = params;
			const { password } = body;

			const result = await guessDrawApiService.joinRoom(
				roomId,
				user.id.toString(),
				user.name,
				password
			);

			set.status = result.status;
			return result;
		},
		{
			body: t.Object({
				password: t.Optional(t.String()),
			}),
		}
	)

	// 获取房间游戏状态
	.get('/:roomId', async ({ params, set }) => {
		const { roomId } = params;
		const gameState = await guessDrawApiService.getGameState(roomId);

		if (!gameState) {
			set.status = 404;
			return {
				success: false,
				message: '房间不存在',
			};
		}

		return {
			success: true,
			data: {
				roomId,
				gameState,
			},
		};
	})

	// 开始游戏
	.post('/:roomId/start', async ({ params, set, user }) => {
		if (!user) {
			set.status = 401;
			return {
				success: false,
				message: '未授权访问',
			};
		}

		const { roomId } = params;

		const result = await guessDrawApiService.startGame(
			roomId,
			user.id.toString()
		);

		set.status = result.status;
		return result;
	})

	// 提交猜测
	.post(
		'/:roomId/guess',
		async ({ params, body, set, user }) => {
			if (!user) {
				set.status = 401;
				return {
					success: false,
					message: '未授权访问',
				};
			}

			const { roomId } = params;
			const { guess } = body;

			const result = await guessDrawApiService.submitGuess(
				roomId,
				user.id.toString(),
				guess
			);

			set.status = result.status;
			return result;
		},
		{
			body: t.Object({
				guess: t.String(),
			}),
		}
	)

	// 获取当前词（仅画者可见）
	.get('/:roomId/word', async ({ params, set, user }) => {
		if (!user) {
			set.status = 401;
			return {
				success: false,
				message: '未授权访问',
			};
		}

		const { roomId } = params;

		const result = await guessDrawApiService.getCurrentWord(
			roomId,
			user.id.toString()
		);

		set.status = result.status;
		return result;
	})

	// 提交绘画数据
	.post(
		'/:roomId/draw',
		async ({ params, set, user }) => {
			if (!user) {
				set.status = 401;
				return {
					success: false,
					message: '未授权访问',
				};
			}

			const { roomId } = params;

			const result = await guessDrawApiService.submitDrawing(
				roomId,
				user.id.toString()
			);

			set.status = result.status;
			return result;
		},
		{
			body: t.Object({
				strokes: t.Array(t.Any()), // Assuming strokes is an array of drawing data
			}),
		}
	)

	// 结束游戏
	.post('/:roomId/end', async ({ params, set, user }) => {
		if (!user) {
			set.status = 401;
			return {
				success: false,
				message: '未授权访问',
			};
		}

		const { roomId } = params;

		const result = await guessDrawApiService.endGame(roomId);

		set.status = result.status;
		return result;
	});
