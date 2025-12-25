import { client } from '../client';

export type FriendSocket = ReturnType<typeof client.api.ws.friends.subscribe>;
type FriendClientMessage = Parameters<FriendSocket['send']>[0];

export const friendWsApi = {
	/**
	 * Establish WebSocket connection for friends
	 */
	connect: (): FriendSocket => {
		return client.api.ws.friends.subscribe();
	},

	/**
	 * Send friend request
	 */
	sendFriendRequest: (connection: FriendSocket, friendId: string) => {
		connection.send({ type: 'send-request', friendId } as FriendClientMessage);
	},

	/**
	 * Accept friend request
	 */
	acceptFriendRequest: (connection: FriendSocket, friendId: string) => {
		connection.send({
			type: 'accept-request',
			friendId,
		} as FriendClientMessage);
	},

	/**
	 * Reject friend request
	 */
	rejectFriendRequest: (connection: FriendSocket, friendId: string) => {
		connection.send({
			type: 'reject-request',
			friendId,
		} as FriendClientMessage);
	},

	/**
	 * Remove friend
	 */
	removeFriend: (connection: FriendSocket, friendId: string) => {
		connection.send({ type: 'remove-friend', friendId } as FriendClientMessage);
	},

	/**
	 * Request friends and friend requests refresh
	 */
	requestRefresh: (connection: FriendSocket) => {
		connection.send({ type: 'refresh' } as FriendClientMessage);
	},
};
