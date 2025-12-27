import {
	createContext,
	useContext,
	useEffect,
	useState,
	type ReactNode,
	useRef,
	useCallback,
} from 'react';
import { chatApi, type Message, type ChatRoom } from '../api/friends-chat';
import { client } from '../api/client';
import { useAuth } from './auth-context';
import { toast } from 'sonner';

interface WebSocketMessage {
	type: 'private_message' | 'group_message';
	data: Message;
}

interface ChatContextType {
	messages: Map<string, Message[]>; // key: userId or roomId
	chatRooms: ChatRoom[];
	isLoading: boolean;
	activeChat: string | null; // userId or roomId
	setActiveChat: (chatId: string | null) => void;
	sendPrivateMessage: (receiverId: string, content: string) => Promise<void>;
	sendGroupMessage: (roomId: string, content: string) => Promise<void>;
	loadPrivateMessages: (userId: string, offset?: number) => Promise<Message[]>;
	loadGroupMessages: (roomId: string) => Promise<void>;
	createChatRoom: (name: string, isPrivate?: boolean) => Promise<void>;
	joinChatRoom: (roomId: string) => Promise<void>;
	refreshChatRooms: () => Promise<void>;
	markMessagesAsRead: (messageIds: number[]) => Promise<void>;
	wsConnected: boolean;
	unreadCounts: Map<string, number>;
	markFriendAsRead: (friendId: string) => Promise<void>;
	fetchUnreadCounts: () => Promise<void>;
}

const ChatContext = createContext<ChatContextType | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
	const { isLogged, user } = useAuth();
	const [messages, setMessages] = useState<Map<string, Message[]>>(new Map());
	const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
	const [isLoading, setIsLoading] = useState(false);
	const [activeChat, setActiveChat] = useState<string | null>(null);
	const [wsConnected, setWsConnected] = useState(false);
	const [unreadCounts, setUnreadCounts] = useState<Map<string, number>>(
		new Map()
	);
	const wsRef = useRef<ReturnType<typeof client.api.ws.chat.subscribe> | null>(
		null
	);

	const fetchUnreadCounts = useCallback(async () => {
		if (!isLogged) return;
		try {
			const { data, error } = await chatApi.getUnreadCounts();
			if (error) throw error;

			if (data && data.success && data.counts) {
				const countsMap = new Map<string, number>();
				Object.entries(data.counts).forEach(([friendId, count]) => {
					countsMap.set(friendId, Number(count));
				});
				setUnreadCounts(countsMap);
			}
		} catch (error) {
			console.error('Failed to fetch unread counts:', error);
		}
	}, [isLogged]);

	const markFriendAsRead = useCallback(
		async (friendId: string) => {
			try {
				// Optimistic update
				setUnreadCounts((prev) => {
					const newCounts = new Map(prev);
					newCounts.set(friendId, 0);
					return newCounts;
				});

				await chatApi.markMessagesAsReadByFriend(friendId);
			} catch (error) {
				console.error('Failed to mark friend messages as read:', error);
				// Revert on error? Maybe just refetch
				fetchUnreadCounts();
			}
		},
		[fetchUnreadCounts]
	);

	const markMessagesAsRead = async (messageIds: number[]) => {
		try {
			await chatApi.markAsRead(messageIds);
		} catch (error) {
			console.error('Failed to mark messages as read:', error);
		}
	};

	const handleWebSocketMessage = useCallback(
		(data: WebSocketMessage) => {
			console.log('[ChatContext] Received WebSocket message:', data);
			switch (data.type) {
				case 'private_message': {
					// 对于私聊，使用对方的ID作为chatId
					if (!user) return;
					const message = data.data;
					const chatId = (
						message.senderId.toString() === user.id.toString()
							? message.receiverId || ''
							: message.senderId
					).toString();
					console.log(
						'[ChatContext] Private message chatId:',
						chatId,
						'user:',
						user.id,
						'sender:',
						message.senderId
					);
					setMessages((prev) => {
						const newMessages = new Map(prev);
						const chatMessages = newMessages.get(chatId) || [];

						// Check if message already exists (prevent duplicates from optimistic updates)
						const messageExists = chatMessages.some((m) => m.id === message.id);
						if (!messageExists) {
							newMessages.set(chatId, [...chatMessages, message]);
							console.log(
								'[ChatContext] Added new message to chat:',
								chatId,
								'count:',
								chatMessages.length + 1
							);
						} else {
							console.log(
								'[ChatContext] Skipping duplicate message:',
								message.id
							);
						}
						return newMessages;
					});

					// Update unread count if not active chat
					if (message.senderId.toString() !== user.id.toString()) {
						if (activeChat !== message.senderId.toString()) {
							setUnreadCounts((prev) => {
								const newCounts = new Map(prev);
								const senderId = message.senderId.toString();
								newCounts.set(senderId, (newCounts.get(senderId) || 0) + 1);
								return newCounts;
							});
						} else {
							// If active chat, mark as read immediately
							markFriendAsRead(message.senderId.toString());
						}
					}

					break;
				}
				case 'group_message': {
					const message = data.data;
					const groupId = (message.receiverId || '').toString();
					setMessages((prev) => {
						const newMessages = new Map(prev);
						const roomMessages = newMessages.get(groupId) || [];

						// Check if message already exists
						const messageExists = roomMessages.some((m) => m.id === message.id);
						if (!messageExists) {
							newMessages.set(groupId, [...roomMessages, message]);
						}
						return newMessages;
					});
					break;
				}
				default:
					break;
			}
		},
		[user, activeChat, markFriendAsRead]
	);

	// Handle WebSocket Logic entirely in this effect
	useEffect(() => {
		if (!user) return;

		let ws: ReturnType<typeof client.api.ws.chat.subscribe> | null = null;
		let reconnectTimeout: ReturnType<typeof setTimeout>;

		const connect = () => {
			try {
				ws = client.api.ws.chat.subscribe();
				wsRef.current = ws;

				const socket = ws.ws;

				socket.addEventListener('open', () => {
					console.log('[ChatContext] WebSocket connected');
					setWsConnected(true);
				});

				socket.addEventListener('message', (event: MessageEvent) => {
					try {
						const data = JSON.parse(event.data);
						console.log('[ChatContext] Received WS data:', data);
						handleWebSocketMessage(data);
					} catch (error) {
						console.error('Failed to parse WebSocket message:', error);
					}
				});

				socket.addEventListener('close', () => {
					console.log('[ChatContext] WebSocket closed');
					setWsConnected(false);
					// Auto-reconnect after 3 seconds
					reconnectTimeout = setTimeout(connect, 3000);
				});

				socket.addEventListener('error', (error: Event) => {
					console.error('WebSocket error:', error);
					setWsConnected(false);
				});
			} catch (error) {
				console.error('Failed to connect to WebSocket:', error);
				// Try to reconnect even if initial connection fails
				reconnectTimeout = setTimeout(connect, 3000);
			}
		};

		connect();

		return () => {
			if (ws) {
				ws.ws.close();
			}
			if (reconnectTimeout) {
				clearTimeout(reconnectTimeout);
			}
			setWsConnected(false);
		};
	}, [user, handleWebSocketMessage]);

	const sendPrivateMessage = async (receiverId: string, content: string) => {
		try {
			const response = await chatApi.sendPrivateMessage(receiverId, content);
			if (response.data?.success) {
				// 服务器会通过 WebSocket 广播消息给发送者和接收者
				// 所以这里不需要手动添加到本地状态
			} else {
				toast.error(response.data?.message || '发送消息失败');
			}
		} catch (error) {
			console.error('Failed to send private message:', error);
			toast.error('发送消息失败');
		}
	};

	const sendGroupMessage = async (roomId: string, content: string) => {
		try {
			const response = await chatApi.sendGroupMessage(roomId, content);
			if (response.data?.success) {
				// 消息会通过WebSocket返回
			} else {
				toast.error(response.data?.message || '发送消息失败');
			}
		} catch (error) {
			console.error('Failed to send private message:', error);
			toast.error('发送消息失败');
		}
	};

	const loadPrivateMessages = useCallback(
		async (userId: string, offset = 0) => {
			console.log(
				'[ChatContext] loadPrivateMessages called with userId:',
				userId,
				'offset:',
				offset
			);
			setIsLoading(true);
			try {
				const response = await chatApi.getPrivateMessages(userId, 50, offset);
				console.log(
					'[ChatContext] API response:',
					JSON.stringify(response, null, 2).slice(0, 500)
				);

				// Handle the response - check if we have a successful response with messages
				if (
					response.data &&
					'success' in response.data &&
					response.data.success &&
					'messages' in response.data &&
					Array.isArray(response.data.messages)
				) {
					const responseMessages = response.data.messages;
					console.log(
						'[ChatContext] Loading',
						responseMessages.length,
						'messages for chat',
						userId,
						'offset:',
						offset
					);
					setMessages((prev) => {
						const newMessages = new Map(prev);
						const existingMessages = newMessages.get(userId) || [];

						if (offset === 0) {
							// First load - replace all messages
							// Reverse because API returns newest first
							newMessages.set(userId, [...responseMessages].reverse());
						} else {
							// Load more - prepend older messages
							// Reverse the new messages and add them to the beginning
							newMessages.set(
								userId,
								[...responseMessages].reverse().concat(existingMessages)
							);
						}
						return newMessages;
					});

					// ✅ 返回消息数组
					return responseMessages;
				} else {
					console.error('[ChatContext] Invalid response:', response);
					// ✅ 返回空数组
					return [];
				}
			} catch (error) {
				console.error('[ChatContext] Failed to load private messages:', error);
				// ✅ 返回空数组
				return [];
			} finally {
				setIsLoading(false);
			}
		},
		[]
	);

	const loadGroupMessages = async (roomId: string) => {
		setIsLoading(true);
		try {
			const response = await chatApi.getGroupMessages(roomId);
			if (response.data?.success) {
				setMessages((prev) => {
					const newMessages = new Map(prev);
					newMessages.set(roomId, response.data.messages);
					return newMessages;
				});
			}
		} catch (error) {
			console.error('Failed to load group messages:', error);
		} finally {
			setIsLoading(false);
		}
	};

	const createChatRoom = async (name: string, isPrivate = false) => {
		setIsLoading(true);
		try {
			const response = await chatApi.createChatRoom(name, isPrivate);
			if (response.data?.success) {
				toast.success('聊天室创建成功');
				await refreshChatRooms();
			} else {
				toast.error(response.error?.status || '创建聊天室失败');
			}
		} catch (error) {
			console.error('Failed to create chat room:', error);
			toast.error('创建聊天室失败');
		} finally {
			setIsLoading(false);
		}
	};

	const joinChatRoom = async (roomId: string) => {
		setIsLoading(true);
		try {
			const response = await chatApi.joinChatRoom(roomId);
			if (response.data?.success) {
				toast.success(response.data.message);
				await refreshChatRooms();
			} else {
				toast.error(response.error?.status || '加入聊天室失败');
			}
		} catch (error) {
			console.error('Failed to join chat room:', error);
			toast.error('加入聊天室失败');
		} finally {
			setIsLoading(false);
		}
	};

	const refreshChatRooms = async () => {
		try {
			const response = await chatApi.getUserChatRooms();
			if (response.data?.success) {
				setChatRooms(response.data.rooms);
			}
		} catch (error) {
			console.error('Failed to refresh chat rooms:', error);
		}
	};

	useEffect(() => {
		if (isLogged && user) {
			refreshChatRooms();
		}
	}, [isLogged, user]);

	// Fetch unread counts on mount/login
	useEffect(() => {
		if (isLogged) {
			fetchUnreadCounts();
		}
	}, [isLogged, fetchUnreadCounts]);

	const value: ChatContextType = {
		messages,
		chatRooms,
		isLoading,
		activeChat,
		setActiveChat,
		sendPrivateMessage,
		sendGroupMessage,
		loadPrivateMessages,
		loadGroupMessages,
		createChatRoom,
		joinChatRoom,
		refreshChatRooms,
		markMessagesAsRead,
		wsConnected,
		unreadCounts,
		markFriendAsRead,
		fetchUnreadCounts,
	};

	return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useChat() {
	const context = useContext(ChatContext);
	if (!context) {
		throw new Error('useChat must be used within a ChatProvider');
	}
	return context;
}
