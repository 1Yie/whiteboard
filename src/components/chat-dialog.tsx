import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useChat } from '@/context/chat-context';
import { useAuth } from '@/context/auth-context';
import {
	Dialog,
	DialogPopup,
	DialogHeader,
	DialogTitle,
	DialogPanel,
	DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, Loader2 } from 'lucide-react';

interface ChatDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	friendId: string;
	friendUsername: string;
}

export function ChatDialog({
	open,
	onOpenChange,
	friendId,
	friendUsername,
}: ChatDialogProps) {
	const { user } = useAuth();
	const {
		messages,
		sendPrivateMessage,
		loadPrivateMessages,
		markFriendAsRead,
	} = useChat();

	const [messageInput, setMessageInput] = useState('');
	const [isLoading, setIsLoading] = useState(false);
	const messagesEndRef = useRef<HTMLDivElement>(null);
	const markedAsReadRef = useRef<string | null>(null);

	// DEBUG: Log the entire messages Map
	useEffect(() => {
		if (open) {
			console.log('[ChatDialog] Dialog opened');
			console.log('[ChatDialog] friendId:', friendId, 'type:', typeof friendId);
			console.log(
				'[ChatDialog] Messages Map keys:',
				Array.from(messages.keys())
			);
			console.log('[ChatDialog] Looking up key:', String(friendId));
			console.log(
				'[ChatDialog] Found messages:',
				messages.get(String(friendId))?.length || 0
			);
		}
	}, [open, messages, friendId]);

	const currentMessages = useMemo(() => {
		const key = String(friendId);
		const result = messages.get(key) || [];
		console.log(
			'[ChatDialog] useMemo - key:',
			key,
			'messages count:',
			result.length
		);
		return result;
	}, [messages, friendId]);

	const scrollToBottom = useCallback(() => {
		messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, []);

	useEffect(() => {
		if (open) {
			console.log(
				'[ChatDialog] Calling loadPrivateMessages with friendId:',
				friendId
			);
			loadPrivateMessages(friendId);

			// Only mark as read if not already marked for this open session
			if (markedAsReadRef.current !== friendId) {
				markFriendAsRead(friendId);
				markedAsReadRef.current = friendId;
			}
		} else {
			// Reset when closed
			markedAsReadRef.current = null;
		}
	}, [open, friendId, loadPrivateMessages, markFriendAsRead]);

	useEffect(() => {
		scrollToBottom();
	}, [currentMessages, scrollToBottom]);

	const handleSendMessage = async () => {
		if (!messageInput.trim()) return;

		// 调试：打印ID信息
		console.log('发送消息调试:', {
			userId: user?.id,
			userIdType: typeof user?.id,
			friendId,
			friendIdType: typeof friendId,
			areEqual: friendId === user?.id?.toString(),
		});

		setIsLoading(true);
		try {
			await sendPrivateMessage(friendId, messageInput);
			setMessageInput('');
		} catch (error) {
			console.error('Failed to send message:', error);
		} finally {
			setIsLoading(false);
		}
	};

	const handleKeyPress = (e: React.KeyboardEvent) => {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			handleSendMessage();
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogPopup className="shadow-md before:hidden sm:max-w-2xl dark:before:hidden">
				<DialogHeader className="border-b px-6 py-4">
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-3">
							<Avatar>
								<AvatarFallback>
									{friendUsername[0].toUpperCase()}
								</AvatarFallback>
							</Avatar>
							<DialogTitle>{friendUsername}</DialogTitle>
						</div>
					</div>
				</DialogHeader>

				<DialogPanel className="p-0">
					<ScrollArea className="h-[400px] bg-slate-100/50 px-6 py-4 dark:bg-slate-950/50">
						<div className="space-y-4">
							{currentMessages.length === 0 ? (
								<div className="text-muted-foreground flex h-full items-center justify-center">
									暂无消息，开始聊天吧！
								</div>
							) : (
								currentMessages.map((msg) => {
									const isOwn = msg.senderId.toString() === user?.id.toString();
									return (
										<div
											key={msg.id}
											className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
										>
											<div
												className={`max-w-[75%] px-4 py-2 shadow-sm ${
													isOwn
														? 'bg-primary text-primary-foreground rounded-2xl rounded-tr-none'
														: 'dark:bg-muted rounded-2xl rounded-tl-none bg-white'
												}`}
											>
												<p className="wrap-break-word whitespace-pre-wrap">
													{msg.content}
												</p>
												<p
													className={`mt-1 text-[10px] ${
														isOwn
															? 'text-primary-foreground/70'
															: 'text-muted-foreground'
													}`}
												>
													{new Date(msg.createdAt).toLocaleTimeString()}
												</p>
											</div>
										</div>
									);
								})
							)}
							<div ref={messagesEndRef} />
						</div>
					</ScrollArea>
				</DialogPanel>

				<DialogFooter variant="default" className="bg-transparent px-6 py-4">
					<div className="flex w-full gap-2">
						<Input
							placeholder="输入消息..."
							value={messageInput}
							onChange={(e) => setMessageInput(e.target.value)}
							onKeyPress={handleKeyPress}
							disabled={isLoading}
							className="flex-1"
						/>
						<Button
							onClick={handleSendMessage}
							disabled={!messageInput.trim() || isLoading}
						>
							{isLoading ? (
								<Loader2 className="h-4 w-4 animate-spin" />
							) : (
								<Send className="h-4 w-4" />
							)}
						</Button>
					</div>
				</DialogFooter>
			</DialogPopup>
		</Dialog>
	);
}
