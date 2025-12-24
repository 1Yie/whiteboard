import { Elysia, t } from 'elysia';
import { auth } from '../utils/verify';
import { boardService } from '../services/board';

export const boardRoutes = new Elysia({ prefix: '/boards' })
	.use(auth)

	.get('/', async () => {
		return await boardService.listRooms();
	})

	.post(
		'/create',
		async ({ body, user }) => {
			return await boardService.createRoom(
				user.id.toString(),
				body.name,
				body.isPrivate,
				body.password
			);
		},
		{
			body: t.Object({
				name: t.String({ minLength: 1, maxLength: 50 }),
				isPrivate: t.Optional(t.Boolean()),
				password: t.Optional(t.String()),
			}),
		}
	)

	.delete(
		'/:id',
		async ({ params, user }) => {
			return await boardService.deleteRoom(params.id, user.id.toString());
		},
		{
			params: t.Object({
				id: t.String(),
			}),
		}
	)

	.get('/:id', async ({ params }) => {
		return await boardService.getRoom(params.id);
	})

	.post(
		'/join',
		async ({ body }) => {
			return await boardService.joinRoom(body.roomId, body.password);
		},
		{
			body: t.Object({
				roomId: t.String(),
				password: t.Optional(t.String()),
			}),
		}
	)

	.get('/stats', async ({ user }) => {
		return await boardService.getUserStats(user.id.toString());
	});
