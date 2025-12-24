import { Elysia, t } from 'elysia';
import { auth } from '../utils/verify';
import { colorClashService } from '../services/color-clash';

export const colorClashRoutes = new Elysia({ prefix: '/color-clash' })
	.use(auth)

	.get('/rooms', async () => {
		return await colorClashService.listRooms();
	})

	.post(
		'/rooms',
		async ({ body, user }) => {
			console.log('创建房间请求体:', JSON.stringify(body, null, 2));
			const {
				name,
				maxPlayers,
				gameTime,
				canvasWidth,
				canvasHeight,
				isPrivate,
				password,
			} = body.json || body;

			return await colorClashService.createRoom(
				user.id.toString(),
				user.name,
				name,
				Number(maxPlayers),
				Number(gameTime),
				Number(canvasWidth),
				Number(canvasHeight),
				isPrivate,
				password
			);
		},
		{
			body: t.Any(),
		}
	)

	.post(
		'/:roomId/join',
		async ({ params, body, user }) => {
			const { roomId } = params;
			const { password } = body;

			return await colorClashService.joinRoom(
				roomId,
				user.id.toString(),
				user.name,
				password
			);
		},
		{
			body: t.Object({
				password: t.Optional(t.String()),
			}),
		}
	)

	.get('/:roomId', async ({ params }) => {
		const { roomId } = params;
		return await colorClashService.getRoomDetails(roomId);
	})

	.post('/:roomId/leave', async ({ params, user }) => {
		const { roomId } = params;
		return await colorClashService.leaveRoom(roomId, user.id.toString());
	});
