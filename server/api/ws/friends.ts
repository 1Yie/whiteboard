import { Elysia, t } from 'elysia';
import { auth } from '../../utils/verify';
import { friendService } from '../../services/friend';

// 存储用户的 WebSocket 连接

//
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const connections = new Map<string, Set<any>>();

export const friendWsRoute = new Elysia().use(auth).ws('/ws/friends', {
	body: t.Union([
		t.Object({ type: t.Literal('send-request'), friendId: t.String() }),
		t.Object({ type: t.Literal('accept-request'), friendId: t.String() }),
		t.Object({ type: t.Literal('reject-request'), friendId: t.String() }),
		t.Object({ type: t.Literal('remove-friend'), friendId: t.String() }),
		t.Object({ type: t.Literal('refresh') }),
		t.Object({ type: t.Literal('ping') }),
	]),

	async open(ws) {
		const { user } = ws.data;
		if (!user) {
			ws.close();
			return;
		}

		const userId = user.id.toString();
		console.log(`Friend WS connected: ${user.name} (${userId})`);

		// 注册连接
		if (!connections.has(userId)) {
			connections.set(userId, new Set());
		}
		connections.get(userId)!.add(ws);

		// 发送初始数据
		try {
			const [friendsResult, requestsResult] = await Promise.all([
				friendService.getFriends(userId),
				friendService.getFriendRequests(userId),
			]);

			ws.send({
				type: 'friends-data',
				friends: friendsResult.friends || [],
				requests: requestsResult.requests || [],
			});
		} catch (err) {
			console.error('Failed to send initial friend data:', err);
		}
	},

	async message(ws, message) {
		const { user } = ws.data;
		if (!user) return;

		const userId = user.id.toString();

		try {
			switch (message.type) {
				case 'send-request': {
					const result = await friendService.sendFriendRequest(
						userId,
						message.friendId
					);
					ws.send({
						type: 'operation-result',
						operation: 'send-request',
						...result,
					});

					// 刷新双方的好友列表
					await sendRefreshToUser(userId);
					await sendRefreshToUser(message.friendId);
					break;
				}

				case 'accept-request': {
					const result = await friendService.acceptFriendRequest(
						userId,
						message.friendId
					);
					ws.send({
						type: 'operation-result',
						operation: 'accept-request',
						...result,
					});

					// 刷新双方的好友列表
					await sendRefreshToUser(userId);
					await sendRefreshToUser(message.friendId);
					break;
				}

				case 'reject-request': {
					const result = await friendService.rejectFriendRequest(
						userId,
						message.friendId
					);
					ws.send({
						type: 'operation-result',
						operation: 'reject-request',
						...result,
					});

					// 刷新双方的好友列表
					await sendRefreshToUser(userId);
					await sendRefreshToUser(message.friendId);
					break;
				}

				case 'remove-friend': {
					const result = await friendService.removeFriend(
						userId,
						message.friendId
					);
					ws.send({
						type: 'operation-result',
						operation: 'remove-friend',
						...result,
					});

					// 刷新双方的好友列表
					await sendRefreshToUser(userId);
					await sendRefreshToUser(message.friendId);
					break;
				}

				case 'refresh': {
					await sendRefreshToUser(userId);
					break;
				}

				case 'ping': {
					ws.send({ type: 'pong' });
					break;
				}
			}
		} catch (error) {
			console.error('Friend WS processing error:', error);
			ws.send({
				type: 'error',
				message: '操作失败',
			});
		}
	},

	close(ws) {
		const { user } = ws.data;
		if (user) {
			const userId = user.id.toString();
			console.log(`Friend WS disconnected: ${user.name} (${userId})`);

			const userConnections = connections.get(userId);
			if (userConnections) {
				userConnections.delete(ws);
				if (userConnections.size === 0) {
					connections.delete(userId);
				}
			}
		}
	},
});

/**
 * 向用户发送刷新数据
 */
async function sendRefreshToUser(userId: string) {
	const userConnections = connections.get(userId);
	if (!userConnections || userConnections.size === 0) return;

	try {
		const [friendsResult, requestsResult] = await Promise.all([
			friendService.getFriends(userId),
			friendService.getFriendRequests(userId),
		]);

		const data = {
			type: 'friends-data',
			friends: friendsResult.friends || [],
			requests: requestsResult.requests || [],
		};

		userConnections.forEach((ws) => {
			try {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				ws.send(data as any);
			} catch (err) {
				console.error('Failed to send friend data to connection:', err);
			}
		});
	} catch (error) {
		console.error('Failed to refresh friend data:', error);
	}
}
