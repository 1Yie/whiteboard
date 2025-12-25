import { db } from '../db';
import { friends, users } from '../db/schema';
import { eq, and, or, sql } from 'drizzle-orm';
import { notificationService } from './notification';

export type FriendStatus = 'pending' | 'accepted' | 'blocked';

export const friendService = {
	/**
	 * 发送好友请求
	 */
	sendFriendRequest: async (userId: string, friendId: string) => {
		try {
			// 检查是否已经是好友或有待处理请求
			const existing = await db
				.select()
				.from(friends)
				.where(
					or(
						and(eq(friends.userId, userId), eq(friends.friendId, friendId)),
						and(eq(friends.userId, friendId), eq(friends.friendId, userId))
					)
				)
				.limit(1);

			if (existing.length > 0) {
				const relation = existing[0];
				if (!relation) {
					return { success: false, message: '发送好友请求失败' };
				}
				if (relation.status === 'accepted') {
					return { success: false, message: '你们已经是好友了' };
				} else if (relation.status === 'pending') {
					if (relation.userId === userId) {
						return {
							success: false,
							message: '你已经发送过好友请求了，请等待对方回应',
						};
					} else {
						return {
							success: false,
							message: '对方已经给你发送了好友请求，请在好友请求中查看',
						};
					}
				} else {
					return { success: false, message: '无法发送好友请求' };
				}
			}

			await db.insert(friends).values({
				userId,
				friendId,
				status: 'pending',
			});

			// 发送好友请求通知给接收者
			try {
				await notificationService.send(
					friendId,
					'新好友请求',
					`有人向你发送了好友请求`,
					{
						type: 'info',
						category: 'friend_request',
					}
				);
			} catch (notificationError) {
				console.error('发送好友请求通知失败:', notificationError);
				// 不影响好友请求的成功
			}

			return { success: true, message: '好友请求已发送' };
		} catch (error) {
			console.error('发送好友请求失败:', error);
			return { success: false, message: '发送好友请求失败' };
		}
	},

	/**
	 * 接受好友请求
	 */
	acceptFriendRequest: async (userId: string, friendId: string) => {
		try {
			const result = await db
				.update(friends)
				.set({ status: 'accepted' })
				.where(
					and(
						eq(friends.userId, friendId),
						eq(friends.friendId, userId),
						eq(friends.status, 'pending')
					)
				)
				.returning();

			if (result.length === 0) {
				return { success: false, message: '好友请求不存在' };
			}

			// 发送接受好友请求的通知给请求者
			try {
				await notificationService.send(
					friendId,
					'好友请求已通过',
					`你的好友请求已被接受`,
					{
						type: 'success',
						category: 'friend_request',
					}
				);
			} catch (notificationError) {
				console.error('发送接受好友请求通知失败:', notificationError);
			}

			return { success: true, message: '已接受好友请求' };
		} catch (error) {
			console.error('接受好友请求失败:', error);
			return { success: false, message: '接受好友请求失败' };
		}
	},

	/**
	 * 拒绝好友请求
	 */
	rejectFriendRequest: async (userId: string, friendId: string) => {
		try {
			await db
				.delete(friends)
				.where(
					and(
						eq(friends.userId, friendId),
						eq(friends.friendId, userId),
						eq(friends.status, 'pending')
					)
				);

			// 发送拒绝好友请求的通知给请求者
			try {
				await notificationService.send(
					friendId,
					'好友请求被拒绝',
					`你的好友请求已被拒绝`,
					{
						type: 'warning',
						category: 'friend_request',
					}
				);
			} catch (notificationError) {
				console.error('发送拒绝好友请求通知失败:', notificationError);
			}

			return { success: true, message: '已拒绝好友请求' };
		} catch (error) {
			console.error('拒绝好友请求失败:', error);
			return { success: false, message: '拒绝好友请求失败' };
		}
	},

	/**
	 * 删除好友
	 */
	removeFriend: async (userId: string, friendId: string) => {
		try {
			await db
				.delete(friends)
				.where(
					or(
						and(eq(friends.userId, userId), eq(friends.friendId, friendId)),
						and(eq(friends.userId, friendId), eq(friends.friendId, userId))
					)
				);

			return { success: true, message: '已删除好友' };
		} catch (error) {
			console.error('删除好友失败:', error);
			return { success: false, message: '删除好友失败' };
		}
	},

	/**
	 * 获取好友列表
	 */
	getFriends: async (userId: string) => {
		try {
			// 查询用户主动添加的好友 (userId = 当前用户)
			const friendList1 = await db
				.select({
					id: friends.id,
					userId: friends.userId,
					friendId: friends.friendId,
					status: friends.status,
					createdAt: friends.createdAt,
					friendUsername: users.username,
				})
				.from(friends)
				.leftJoin(users, eq(friends.friendId, users.id))
				.where(and(eq(friends.userId, userId), eq(friends.status, 'accepted')));

			// 查询添加当前用户为好友的人 (friendId = 当前用户)
			// 注意: 在这种情况下，真正的"好友"是 userId，不是 friendId
			const friendList2Raw = await db
				.select({
					id: friends.id,
					userId: friends.userId,
					friendId: friends.friendId,
					status: friends.status,
					createdAt: friends.createdAt,
					friendUsername: users.username,
				})
				.from(friends)
				.leftJoin(users, eq(friends.userId, users.id))
				.where(
					and(eq(friends.friendId, userId), eq(friends.status, 'accepted'))
				);

			// 将 friendList2 中的 userId 和 friendId 交换，使 friendId 始终表示"对方的ID"
			const friendList2 = friendList2Raw.map((f) => ({
				...f,
				friendId: f.userId, // 对方是发起添加的人，所以用 userId 作为 friendId
				userId: f.friendId, // 当前用户是 friendId
			}));

			// 合并两个列表
			const allFriends = [...friendList1, ...friendList2];

			// 将SQLite日期字符串转换为ISO字符串
			const processedFriends = allFriends.map((friend) => {
				let createdAtStr: string;
				try {
					// SQLite的CURRENT_TIMESTAMP返回格式如 "2025-12-25 06:41:47"
					// 需要转换为ISO格式
					if (typeof friend.createdAt === 'string') {
						// 直接解析SQLite的日期时间字符串
						const date = new Date(friend.createdAt.replace(' ', 'T') + 'Z');
						if (!isNaN(date.getTime())) {
							createdAtStr = date.toISOString();
						} else {
							createdAtStr = new Date().toISOString();
							console.warn(
								'Invalid createdAt for friend:',
								friend.id,
								'using current time'
							);
						}
					} else {
						createdAtStr = new Date().toISOString();
						console.warn(
							'Unexpected createdAt type for friend:',
							friend.id,
							'Type:',
							typeof friend.createdAt
						);
					}
				} catch (error) {
					createdAtStr = new Date().toISOString();
					console.warn(
						'Error converting createdAt for friend:',
						friend.id,
						error
					);
				}
				return {
					...friend,
					createdAt: createdAtStr,
				};
			});

			return { success: true, friends: processedFriends };
		} catch (error) {
			console.error('获取好友列表失败:', error);
			return { success: false, message: '获取好友列表失败', friends: [] };
		}
	},

	/**
	 * 获取好友请求列表
	 */
	getFriendRequests: async (userId: string) => {
		try {
			const requests = await db
				.select({
					id: friends.id,
					userId: friends.userId,
					friendId: friends.friendId,
					status: friends.status,
					createdAt: friends.createdAt,
					requesterUsername: users.username,
				})
				.from(friends)
				.leftJoin(users, eq(friends.userId, users.id))
				.where(
					and(eq(friends.friendId, userId), eq(friends.status, 'pending'))
				);

			// 将SQLite日期字符串转换为ISO字符串
			const processedRequests = requests.map((request) => {
				let createdAtStr: string;
				try {
					// SQLite的CURRENT_TIMESTAMP返回格式如 "2025-12-25 06:41:47"
					// 需要转换为ISO格式
					if (typeof request.createdAt === 'string') {
						// 直接解析SQLite的日期时间字符串
						const date = new Date(request.createdAt.replace(' ', 'T') + 'Z');
						if (!isNaN(date.getTime())) {
							createdAtStr = date.toISOString();
						} else {
							createdAtStr = new Date().toISOString();
							console.warn(
								'Invalid createdAt for request:',
								request.id,
								'using current time'
							);
						}
					} else {
						createdAtStr = new Date().toISOString();
						console.warn(
							'Unexpected createdAt type for request:',
							request.id,
							'Type:',
							typeof request.createdAt
						);
					}
				} catch (error) {
					createdAtStr = new Date().toISOString();
					console.warn(
						'Error converting createdAt for request:',
						request.id,
						error
					);
				}
				return {
					...request,
					createdAt: createdAtStr,
				};
			});

			return { success: true, requests: processedRequests };
		} catch (error) {
			console.error('获取好友请求失败:', error);
			return { success: false, message: '获取好友请求失败', requests: [] };
		}
	},

	/**
	 * 搜索用户
	 */
	searchUsers: async (query: string, currentUserId: string, limit = 20) => {
		try {
			const userList = await db
				.select({
					id: users.id,
					username: users.username,
					status: friends.status,
				})
				.from(users)
				.leftJoin(
					friends,
					or(
						and(
							sql`${friends.userId} = CAST(${users.id} AS TEXT)`,
							eq(friends.friendId, currentUserId)
						),
						and(
							eq(friends.userId, currentUserId),
							sql`${friends.friendId} = CAST(${users.id} AS TEXT)`
						)
					)
				)
				.where(
					and(
						sql`${users.username} LIKE ${`%${query}%`}` // 模糊搜索
						// sql`${users.id} != ${Number(currentUserId)}` // 排除自己
					)
				)
				.limit(limit);

			// 处理搜索结果，为没有关系的用户设置status为'none'
			const processedUsers = userList.map((user) => ({
				id: user.id,
				username: user.username,
				status: user.status || 'none',
			}));

			return { success: true, users: processedUsers };
		} catch (error) {
			console.error('搜索用户失败:', error);
			return { success: false, message: '搜索用户失败', users: [] };
		}
	},
};
