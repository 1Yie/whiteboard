import { Elysia } from 'elysia';
import { auth } from '../../utils/verify';
import { chatService } from '../../services/chat';

export const chatWsRoute = new Elysia({ prefix: '/ws' }).use(auth).ws('/chat', {
	open(ws) {
		const userId = ws.data.user.id.toString();
		console.log(`Chat WS opened for user ${userId}`);
		chatService.registerConnection(userId, ws.raw);
	},
	message(ws, message) {
		try {
			const data = JSON.parse(message as string);
			const userId = ws.data.user.id.toString();

			switch (data.type) {
				case 'private_message':
					chatService.sendPrivateMessage(
						userId,
						data.receiverId,
						data.content,
						data.messageType || 'text'
					);
					break;
				case 'group_message':
					chatService.sendGroupMessage(
						userId,
						data.roomId,
						data.content,
						data.messageType || 'text'
					);
					break;
				default:
					ws.send(
						JSON.stringify({
							type: 'error',
							message: 'Unknown message type',
						})
					);
			}
		} catch (error) {
			ws.send(
				JSON.stringify({
					type: 'error',
					message: 'Invalid message format',
				})
			);
		}
	},
	close(ws) {
		const userId = ws.data.user.id.toString();
		console.log(`Chat WS closed for user ${userId}`);
		chatService.removeConnection(userId, ws.raw);
	},
});
