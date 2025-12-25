import { Elysia, t } from 'elysia';
import { auth } from '../utils/verify';
import { friendService } from '../services/friend';

const SuccessResponse = t.Object({
	success: t.Boolean(),
	message: t.String(),
});

const ErrorResponse = t.Object({
	success: t.Boolean({ default: false }),
	message: t.String(),
});

const FriendSchema = t.Object({
	id: t.Number(),
	userId: t.String(),
	friendId: t.String(),
	status: t.String(),
	createdAt: t.String(),
	friendUsername: t.Union([t.String(), t.Null()]),
});

const FriendRequestSchema = t.Object({
	id: t.Number(),
	userId: t.String(),
	friendId: t.String(),
	status: t.String(),
	createdAt: t.String(),
	requesterUsername: t.Union([t.String(), t.Null()]),
});

const UserSchema = t.Object({
	id: t.Number(),
	username: t.String(),
	status: t.Optional(t.String()), // 'none', 'pending', 'accepted', 'blocked'
});

export const friendRoutes = new Elysia({ prefix: '/friends' })
	.use(auth)

	// 发送好友请求
	.post(
		'/request',
		async ({ body, user }) => {
			const result = await friendService.sendFriendRequest(
				user.id.toString(),
				body.friendId
			);
			return result;
		},
		{
			body: t.Object({
				friendId: t.String({ description: '好友用户ID' }),
			}),
			response: {
				200: SuccessResponse,
				400: ErrorResponse,
			},
			detail: {
				tags: ['Friends'],
				summary: '发送好友请求',
				description: '向指定用户发送好友请求。',
			},
		}
	)

	// 接受好友请求
	.post(
		'/accept',
		async ({ body, user }) => {
			const result = await friendService.acceptFriendRequest(
				user.id.toString(),
				body.friendId
			);
			return result;
		},
		{
			body: t.Object({
				friendId: t.String({ description: '好友用户ID' }),
			}),
			response: {
				200: SuccessResponse,
				400: ErrorResponse,
			},
			detail: {
				tags: ['Friends'],
				summary: '接受好友请求',
				description: '接受来自指定用户的好友请求。',
			},
		}
	)

	// 拒绝好友请求
	.post(
		'/reject',
		async ({ body, user }) => {
			const result = await friendService.rejectFriendRequest(
				user.id.toString(),
				body.friendId
			);
			return result;
		},
		{
			body: t.Object({
				friendId: t.String({ description: '好友用户ID' }),
			}),
			response: {
				200: SuccessResponse,
				400: ErrorResponse,
			},
			detail: {
				tags: ['Friends'],
				summary: '拒绝好友请求',
				description: '拒绝来自指定用户的好友请求。',
			},
		}
	)

	// 删除好友
	.delete(
		'/:friendId',
		async ({ params, user }) => {
			const result = await friendService.removeFriend(
				user.id.toString(),
				params.friendId
			);
			return result;
		},
		{
			params: t.Object({
				friendId: t.String({ description: '好友用户ID' }),
			}),
			response: {
				200: SuccessResponse,
				400: ErrorResponse,
			},
			detail: {
				tags: ['Friends'],
				summary: '删除好友',
				description: '删除指定好友关系。',
			},
		}
	)

	// 获取好友列表
	.get(
		'/',
		async ({ user }) => {
			const result = await friendService.getFriends(user.id.toString());
			return result;
		},
		{
			response: {
				200: t.Object({
					success: t.Boolean(),
					friends: t.Array(FriendSchema),
				}),
				400: ErrorResponse,
			},
			detail: {
				tags: ['Friends'],
				summary: '获取好友列表',
				description: '获取当前用户的好友列表。',
			},
		}
	)

	// 获取好友请求列表
	.get(
		'/requests',
		async ({ user }) => {
			const result = await friendService.getFriendRequests(user.id.toString());
			return result;
		},
		{
			response: {
				200: t.Object({
					success: t.Boolean(),
					requests: t.Array(FriendRequestSchema),
				}),
				400: ErrorResponse,
			},
			detail: {
				tags: ['Friends'],
				summary: '获取好友请求',
				description: '获取发送给当前用户的好友请求。',
			},
		}
	)

	// 搜索用户
	.get(
		'/search',
		async ({ query, user }) => {
			// 如果没有搜索关键词，返回空结果
			if (!query.q || query.q.trim() === '') {
				return { success: true, users: [] };
			}

			const result = await friendService.searchUsers(
				query.q,
				user.id.toString(),
				query.limit ? parseInt(query.limit) : 20
			);
			return result;
		},
		{
			query: t.Object({
				q: t.Optional(t.String({ description: '搜索关键词' })),
				limit: t.Optional(t.String({ description: '结果数量限制' })),
			}),
			response: {
				200: t.Object({
					success: t.Boolean(),
					users: t.Array(UserSchema),
				}),
				400: ErrorResponse,
			},
			detail: {
				tags: ['Friends'],
				summary: '搜索用户',
				description: '根据用户名搜索用户。',
			},
		}
	);
