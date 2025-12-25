import { client } from './client';

// 好友相关API
export const friendApi = {
	// 发送好友请求
	sendFriendRequest: async (friendId: string) => {
		return client.api.friends.request.post({ friendId });
	},

	// 接受好友请求
	acceptFriendRequest: async (friendId: string) => {
		return client.api.friends.accept.post({ friendId });
	},

	// 拒绝好友请求
	rejectFriendRequest: async (friendId: string) => {
		return client.api.friends.reject.post({ friendId });
	},

	// 删除好友
	removeFriend: async (friendId: string) => {
		return client.api.friends({ friendId }).delete();
	},

	// 获取好友列表
	getFriends: async () => {
		return client.api.friends.get();
	},

	// 获取好友请求列表
	getFriendRequests: async () => {
		return client.api.friends.requests.get();
	},

	// 搜索用户
	searchUsers: async (query: string, limit = 20) => {
		if (!query || !query.trim()) {
			return { success: true, users: [] };
		}
		return client.api.friends.search.get({
			query: {
				q: query,
				limit: limit.toString(),
			},
		});
	},
};

// 聊天相关API
export const chatApi = {
	// 发送私聊消息
	sendPrivateMessage: async (
		receiverId: string,
		content: string,
		type = 'text'
	) => {
		return client.api.chat.private.post({ receiverId, content, type });
	},

	// 发送群聊消息
	sendGroupMessage: async (roomId: string, content: string, type = 'text') => {
		return client.api.chat.group.post({ roomId, content, type });
	},

	// 获取私聊消息
	getPrivateMessages: async (userId: string, limit = 50, offset = 0) => {
		return client.api.chat.private({ userId }).get({
			query: {
				limit: limit.toString(),
				offset: offset.toString(),
			},
		});
	},

	// 获取群聊消息
	getGroupMessages: async (roomId: string, limit = 50, offset = 0) => {
		return client.api.chat.group({ roomId }).get({
			query: {
				limit: limit.toString(),
				offset: offset.toString(),
			},
		});
	},

	// 标记消息已读
	markAsRead: async (messageIds: number[]) => {
		return client.api.chat.read.post({ messageIds });
	},

	// 标记与特定好友的消息为已读
	markMessagesAsReadByFriend: async (friendId: string) => {
		return client.api.chat.read({ friendId }).post();
	},

	// 获取每个好友的未读消息数量
	getUnreadCounts: async () => {
		return client.api.chat['unread-counts'].get();
	},

	// 创建聊天室
	createChatRoom: async (name: string, isPrivate = false) => {
		return client.api.chat.room.post({ name, isPrivate });
	},

	// 加入聊天室
	joinChatRoom: async (roomId: string) => {
		return client.api.chat.room({ roomId }).join.post();
	},

	// 获取用户聊天室列表
	getUserChatRooms: async () => {
		return client.api.chat.rooms.get();
	},
};

// 类型定义
export interface Friend {
	id: number;
	userId: string;
	friendId: string;
	status: 'pending' | 'accepted' | 'blocked';
	createdAt: Date;
	friendUsername: string;
}

export interface FriendRequest {
	id: number;
	userId: string;
	friendId: string;
	status: string;
	createdAt: Date;
	requesterUsername: string;
}

export interface User {
	id: number;
	username: string;
	status?: 'none' | 'pending' | 'accepted' | 'blocked';
}

export interface Message {
	id: number;
	senderId: string;
	receiverId: string | null;
	roomId: string | null;
	content: string;
	type: 'text' | 'image' | 'system';
	isRead: boolean;
	createdAt: Date;
}

export interface ChatRoom {
	id: string;
	name: string;
	ownerId: string;
	isPrivate: boolean | null;
	createdAt: Date | null;
}
