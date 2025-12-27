import {
	useState,
	useEffect,
	useRef,
	useMemo,
	useCallback,
	useLayoutEffect,
} from 'react';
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
import { Send, Loader2 } from 'lucide-react';
interface ChatDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	friendId: string;
	friendUsername: string;
}

interface PrivateMessages {
	id: string;
	senderId: string;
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
	const [isSending, setIsSending] = useState(false);

	const [hasMore, setHasMore] = useState(true);
	const [isHistoryLoading, setIsHistoryLoading] = useState(false);
	const [initialLoaded, setInitialLoaded] = useState(false);

	const [requestCount, setRequestCount] = useState(0);

	const scrollContainerRef = useRef<HTMLDivElement>(null);
	const messagesEndRef = useRef<HTMLDivElement>(null);
	const topSentinelRef = useRef<HTMLDivElement>(null);

	const isFetchingRef = useRef(false);
	const beforeLoadScrollHeightRef = useRef(0);
	const markedAsReadRef = useRef<string | null>(null);

	const currentMessages = useMemo(() => {
		const msgs = messages.get(friendId);
		return msgs || [];
	}, [messages, friendId]);

	useEffect(() => {
		if (open) {
			setHasMore(true);
			setInitialLoaded(false);
			setIsHistoryLoading(false);
			isFetchingRef.current = false;
			beforeLoadScrollHeightRef.current = 0;
			setRequestCount(0);

			(
				loadPrivateMessages as unknown as (
					friendId: string,
					offset: number
				) => Promise<PrivateMessages[]>
			)(friendId, 0);

			if (markedAsReadRef.current !== friendId) {
				markFriendAsRead(friendId);
				markedAsReadRef.current = friendId;
			}
		} else {
			markedAsReadRef.current = null;
		}
	}, [open, friendId, loadPrivateMessages, markFriendAsRead]);

	useEffect(() => {
		if (
			open &&
			currentMessages.length > 0 &&
			!initialLoaded &&
			!isFetchingRef.current
		) {
			const timer = setTimeout(() => {
				if (scrollContainerRef.current) {
					scrollContainerRef.current.scrollTop =
						scrollContainerRef.current.scrollHeight;
				}
				setInitialLoaded(true);
			}, 50);
			return () => clearTimeout(timer);
		}
	}, [open, currentMessages.length, initialLoaded]);

	const loadMoreHistory = useCallback(async () => {
		if (isFetchingRef.current || !hasMore || !initialLoaded) return;

		const container = scrollContainerRef.current;
		if (!container) return;

		const currentOffset = currentMessages.length;
		isFetchingRef.current = true;
		setIsHistoryLoading(true);
		beforeLoadScrollHeightRef.current = container.scrollHeight;

		try {
			const result = await loadPrivateMessages(friendId, currentOffset);

			const newMsgs = Array.isArray(result) ? result : [];

			if (newMsgs.length === 0) {
				setHasMore(false);
				isFetchingRef.current = false;
			} else {
				setRequestCount((prev) => prev + 1);
			}
		} catch (error) {
			console.error('加载失败:', error);
			isFetchingRef.current = false;
		} finally {
			setIsHistoryLoading(false);
		}
	}, [
		hasMore,
		initialLoaded,
		currentMessages.length,
		friendId,
		loadPrivateMessages,
	]);

	useEffect(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0].isIntersecting) {
					console.log('[ChatDialog] Sentinel 进入视口');
					loadMoreHistory();
				}
			},
			{ threshold: 0.1 }
		);

		if (topSentinelRef.current) {
			observer.observe(topSentinelRef.current);
		}

		return () => observer.disconnect();
	}, [loadMoreHistory]);

	useLayoutEffect(() => {
		if (beforeLoadScrollHeightRef.current > 0 && scrollContainerRef.current) {
			const container = scrollContainerRef.current;
			const newScrollHeight = container.scrollHeight;
			const oldScrollHeight = beforeLoadScrollHeightRef.current;
			const addedHeight = newScrollHeight - oldScrollHeight;

			// 只有当高度确实增加了，才调整位置
			if (addedHeight > 0) {
				container.scrollTop = addedHeight;
				console.log(`[ChatDialog] 位置修正: +${addedHeight}px`);
			}

			beforeLoadScrollHeightRef.current = 0;

			// 延时解锁，防止 observer 瞬间再次触发
			setTimeout(() => {
				isFetchingRef.current = false;
			}, 100);
		}
	}, [currentMessages.length, requestCount]);

	useEffect(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				if (
					entries[0].isIntersecting &&
					hasMore &&
					initialLoaded &&
					!isFetchingRef.current
				) {
					loadMoreHistory();
				}
			},
			{ threshold: 0.1 }
		);

		if (topSentinelRef.current) {
			observer.observe(topSentinelRef.current);
		}

		return () => observer.disconnect();
	}, [
		hasMore,
		initialLoaded,
		currentMessages.length,
		requestCount,
		loadMoreHistory,
	]);

	const handleSendMessage = async () => {
		if (!messageInput.trim()) return;
		setIsSending(true);
		try {
			await sendPrivateMessage(friendId, messageInput);
			setMessageInput('');
			setTimeout(() => {
				if (scrollContainerRef.current) {
					scrollContainerRef.current.scrollTo({
						top: scrollContainerRef.current.scrollHeight,
						behavior: 'smooth',
					});
				}
			}, 100);
		} catch (error) {
			console.error('Failed to send message:', error);
		} finally {
			setIsSending(false);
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
									{friendUsername?.[0]?.toUpperCase() || '?'}
								</AvatarFallback>
							</Avatar>
							<DialogTitle>{friendUsername}</DialogTitle>
						</div>
					</div>
				</DialogHeader>

				<DialogPanel className="p-0">
					<div
						ref={scrollContainerRef}
						className="scrollbar-thin h-[400px] overflow-y-auto bg-slate-100/50 px-6 py-4 dark:bg-slate-950/50 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-300 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700 dark:hover:[&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-track]:bg-transparent"
					>
						<div className="min-h-full space-y-4">
							<div className="flex w-full flex-col items-center justify-start">
								{/* 隐形触发点，高度设为 1px 确保能被检测到 */}
								<div
									ref={topSentinelRef}
									className="h-px w-full opacity-0"
								></div>

								{/* Loading 状态 */}
								{isHistoryLoading && (
									<div className="flex w-full justify-center py-2">
										<Loader2 className="text-muted-foreground h-4 w-4 animate-spin" />
									</div>
								)}

								{/* 暂无更多消息提示 */}
								{!hasMore && currentMessages.length > 0 && (
									<div className="w-full py-4 text-center">
										<span className="text-muted-foreground/50 rounded-full bg-slate-100/50 px-3 py-1 text-xs select-none dark:bg-slate-900/50">
											- 消息已经到顶啦 -
										</span>
									</div>
								)}
							</div>

							{currentMessages.length === 0 ? (
								<div className="text-muted-foreground flex h-full items-center justify-center pt-20">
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
					</div>
				</DialogPanel>

				<DialogFooter variant="default" className="bg-transparent px-6 py-4">
					<div className="flex w-full gap-2">
						<Input
							placeholder="输入消息..."
							value={messageInput}
							onChange={(e) => setMessageInput(e.target.value)}
							onKeyPress={handleKeyPress}
							disabled={isSending}
							className="flex-1"
						/>
						<Button
							onClick={handleSendMessage}
							disabled={!messageInput.trim() || isSending}
						>
							{isSending ? (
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
