import { Elysia, t } from 'elysia';
import { auth } from '../utils/verify';
import { chatService, type MessageType } from '../services/chat';

const SuccessResponse = t.Object({
	success: t.Boolean(),
	message: t.String(),
});

const ErrorResponse = t.Object({
	success: t.Boolean({ default: false }),
	message: t.String(),
});

const MessageSchema = t.Any();
// const MessageSchema = t.Object({
// 	id: t.Number(),
// 	senderId: t.String(),
// 	receiverId: t.Union([t.String(), t.Null()]),
// 	roomId: t.Union([t.String(), t.Null()]),
// 	content: t.String(),
// 	type: t.Union([t.String(), t.Null()]),
// 	isRead: t.Union([t.Boolean(), t.Null()]),
// 	createdAt: t.Union([t.Date(), t.Number(), t.Null()]), // 支持 Date 或 timestamp
// });

const ChatRoomSchema = t.Object({
	id: t.String(),
	name: t.String(),
	ownerId: t.String(),
	isPrivate: t.Union([t.Boolean(), t.Null()]),
	createdAt: t.Union([t.Date(), t.Null()]),
});

export const chatRoutes = new Elysia({ prefix: '/chat' })
	.use(auth)

	// 发送私聊消息
	.post(
		'/private',
		async ({ body, user, set }) => {
			console.log(
				`[API] POST /private called by user ${user.id} to ${body.receiverId}`
			);
			const result = await chatService.sendPrivateMessage(
				user.id.toString(),
				body.receiverId,
				body.content,
				(body.type || 'text') as MessageType
			);
			if (!result.success) {
				set.status = 422;
			}
			return result;
		},
		{
			body: t.Object({
				receiverId: t.String({ description: '接收者用户ID' }),
				content: t.String({ description: '消息内容' }),
				type: t.Optional(
					t.String({ description: '消息类型', default: 'text' })
				),
			}),
			response: {
				200: t.Object({
					success: t.Boolean(),
					message: MessageSchema,
				}),
				422: ErrorResponse,
			},
			detail: {
				tags: ['Chat'],
				summary: '发送私聊消息',
				description: '向指定用户发送私聊消息。',
			},
		}
	)

	// 发送群聊消息
	.post(
		'/group',
		async ({ body, user, set }) => {
			console.log(
				`[API] POST /group called by user ${user.id} to room ${body.roomId}`
			);
			const result = await chatService.sendGroupMessage(
				user.id.toString(),
				body.roomId,
				body.content,
				(body.type || 'text') as MessageType
			);
			if (!result.success) {
				set.status = 400;
			}
			return result;
		},
		{
			body: t.Object({
				roomId: t.String({ description: '聊天室ID' }),
				content: t.String({ description: '消息内容' }),
				type: t.Optional(
					t.String({ description: '消息类型', default: 'text' })
				),
			}),
			response: {
				200: t.Object({
					success: t.Boolean(),
					message: MessageSchema,
				}),
				400: ErrorResponse,
			},
			detail: {
				tags: ['Chat'],
				summary: '发送群聊消息',
				description: '向指定聊天室发送群聊消息。',
			},
		}
	)

	// 获取私聊消息
	.get(
		'/private/:userId',
		async ({ params, query, user }) => {
			const result = await chatService.getPrivateMessages(
				user.id.toString(),
				params.userId,
				query.limit ? parseInt(query.limit) : 50,
				query.offset ? parseInt(query.offset) : 0
			);
			return result;
		},
		{
			params: t.Object({
				userId: t.String({ description: '对方用户ID' }),
			}),
			query: t.Object({
				limit: t.Optional(t.String({ description: '消息数量限制' })),
				offset: t.Optional(t.String({ description: '偏移量' })),
			}),
			response: {
				200: t.Object({
					success: t.Boolean(),
					messages: t.Array(MessageSchema),
				}),
				400: ErrorResponse,
			},
			detail: {
				tags: ['Chat'],
				summary: '获取私聊消息',
				description: '获取与指定用户的私聊消息历史。',
			},
		}
	)

	// 获取群聊消息
	.get(
		'/group/:roomId',
		async ({ params, query }) => {
			const result = await chatService.getGroupMessages(
				params.roomId,
				query.limit ? parseInt(query.limit) : 50,
				query.offset ? parseInt(query.offset) : 0
			);
			return result;
		},
		{
			params: t.Object({
				roomId: t.String({ description: '聊天室ID' }),
			}),
			query: t.Object({
				limit: t.Optional(t.String({ description: '消息数量限制' })),
				offset: t.Optional(t.String({ description: '偏移量' })),
			}),
			response: {
				200: t.Object({
					success: t.Boolean(),
					messages: t.Array(MessageSchema),
				}),
				400: ErrorResponse,
			},
			detail: {
				tags: ['Chat'],
				summary: '获取群聊消息',
				description: '获取指定聊天室的消息历史。',
			},
		}
	)

	// 标记消息已读
	.post(
		'/read',
		async ({ user }) => {
			const result = await chatService.markAsRead(user.id.toString());
			return result;
		},
		{
			body: t.Object({
				messageIds: t.Array(t.Number(), { description: '消息ID列表' }),
			}),
			response: {
				200: SuccessResponse,
				400: ErrorResponse,
			},
			detail: {
				tags: ['Chat'],
				summary: '标记消息已读',
				description: '将指定消息标记为已读。',
			},
		}
	)

	// 标记与特定好友的消息为已读
	.post(
		'/read/:friendId',
		async ({ params, user }) => {
			const result = await chatService.markPrivateMessagesAsRead(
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
				tags: ['Chat'],
				summary: '标记好友消息已读',
				description: '将与指定好友的所有未读消息标记为已读。',
			},
		}
	)

	// 获取每个好友的未读消息数量
	.get(
		'/unread-counts',
		async ({ user }) => {
			const result = await chatService.getUnreadCountPerFriend(
				user.id.toString()
			);
			return result;
		},
		{
			response: {
				200: t.Object({
					success: t.Boolean(),
					counts: t.Record(t.String(), t.Number()),
				}),
				400: ErrorResponse,
			},
			detail: {
				tags: ['Chat'],
				summary: '获取未读消息数量',
				description: '获取每个好友的未读私聊消息数量。',
			},
		}
	)

	// 创建聊天室
	.post(
		'/room',
		async ({ body, user }) => {
			const result = await chatService.createChatRoom(
				body.name,
				user.id.toString(),
				body.isPrivate || false
			);
			return result;
		},
		{
			body: t.Object({
				name: t.String({ description: '聊天室名称' }),
				isPrivate: t.Optional(t.Boolean({ description: '是否私密聊天室' })),
			}),
			response: {
				200: t.Object({
					success: t.Boolean(),
					roomId: t.String(),
				}),
				400: t.Object({
					success: t.Boolean({ default: false }),
					message: t.String(),
					roomId: t.Optional(t.String()),
				}),
			},
			detail: {
				tags: ['Chat'],
				summary: '创建聊天室',
				description: '创建一个新的聊天室。',
			},
		}
	)

	// 加入聊天室
	.post(
		'/room/:roomId/join',
		async ({ params, user }) => {
			const result = await chatService.joinChatRoom(
				params.roomId,
				user.id.toString()
			);
			return result;
		},
		{
			params: t.Object({
				roomId: t.String({ description: '聊天室ID' }),
			}),
			response: {
				200: SuccessResponse,
				400: ErrorResponse,
			},
			detail: {
				tags: ['Chat'],
				summary: '加入聊天室',
				description: '加入指定的聊天室。',
			},
		}
	)

	// 获取用户聊天室列表
	.get(
		'/rooms',
		async ({ user }) => {
			const result = await chatService.getUserChatRooms(user.id.toString());
			return result;
		},
		{
			response: {
				200: t.Object({
					success: t.Boolean(),
					rooms: t.Array(ChatRoomSchema),
				}),
				400: ErrorResponse,
			},
			detail: {
				tags: ['Chat'],
				summary: '获取用户聊天室',
				description: '获取当前用户加入的聊天室列表。',
			},
		}
	);
