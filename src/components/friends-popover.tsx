import { useState, useMemo } from 'react';
import { useFriends } from '@/context/friend-context';
import { useAuth } from '@/context/auth-context';
import { useChat } from '@/context/chat-context';
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
	Search,
	UserPlus,
	UserMinus,
	Check,
	X,
	User,
	Users,
	MessageCircle,
} from 'lucide-react';

import { ChatDialog } from '@/components/chat-dialog';
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';

import { type Friend } from '../api/friends-chat';

interface FriendsPopoverProps {
	className?: string;
	size?:
		| 'default'
		| 'icon'
		| 'icon-lg'
		| 'icon-sm'
		| 'icon-xl'
		| 'icon-xs'
		| 'lg'
		| 'sm'
		| 'xl'
		| 'xs';
	iconClassName?: string;
}

export function FriendsPopover({
	className,
	size = 'icon',
	iconClassName,
}: FriendsPopoverProps) {
	const { user } = useAuth();
	const {
		friends,
		friendRequests,
		isLoading,
		sendFriendRequest,
		acceptFriendRequest,
		rejectFriendRequest,
		removeFriend,
		searchUsers,

		refreshFriendRequests,
	} = useFriends();
	const { unreadCounts } = useChat();

	const [searchQuery, setSearchQuery] = useState('');
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const [searchResults, setSearchResults] = useState<any[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	const [open, setOpen] = useState(false);
	const [chatOpen, setChatOpen] = useState(false);
	const [selectedFriend, setSelectedFriend] = useState<{
		id: string;
		username: string;
	} | null>(null);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [friendToDelete, setFriendToDelete] = useState<Friend | null>(null);

	const handleSearch = async () => {
		if (!searchQuery.trim()) return;

		setIsSearching(true);
		try {
			const results = await searchUsers(searchQuery);
			setSearchResults(results);
		} catch (error) {
			console.error('Search failed:', error);
		} finally {
			setIsSearching(false);
		}
	};

	const handleSendRequest = async (friendId: string) => {
		const success = await sendFriendRequest(friendId);
		if (success) {
			setSearchResults([]);
			setSearchQuery('');
			// 刷新好友请求列表以更新UI状态
			await refreshFriendRequests();
		}
	};

	const handleOpenChat = (friendId: string, friendUsername: string) => {
		setSelectedFriend({ id: friendId, username: friendUsername });
		setChatOpen(true);
	};

	const totalNotifications = friendRequests.length;
	console.log(
		'[FriendsPopover] Rendering with friendRequests:',
		friendRequests
	);
	console.log('[FriendsPopover] Total notifications:', totalNotifications);
	console.log(
		'[FriendsPopover] Should show requests:',
		friendRequests.length > 0
	);

	// Calculate total unread chat messages
	const totalChatUnreadCount = useMemo(() => {
		let total = 0;
		unreadCounts.forEach((count: number) => {
			total += count;
		});
		return total;
	}, [unreadCounts]);

	const totalUnreadCount = friendRequests.length + totalChatUnreadCount;

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Button
						variant="ghost"
						size={size}
						className={`relative ${className}`}
						title="好友与通知"
					>
						<Users className={iconClassName || 'h-5 w-5'} />
						{totalUnreadCount > 0 && (
							<span className="absolute top-0 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-gray-950">
								{totalUnreadCount > 99 ? '99+' : totalUnreadCount}
							</span>
						)}
					</Button>
				}
			/>
			<PopoverContent
				align="end"
				className="w-80 p-0 shadow-lg sm:w-96"
				sideOffset={8}
			>
				<div className="flex items-center justify-between px-1 pb-4">
					<h4 className="text-sm font-semibold">好友管理</h4>
					<div className="flex items-center gap-2">
						<Input
							placeholder="搜索用户..."
							value={searchQuery}
							onChange={(e) => {
								setSearchQuery(e.target.value);
								if (!e.target.value.trim()) {
									setSearchResults([]);
								}
							}}
							onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
							className="h-7 w-40 text-xs"
						/>
						<Button
							onClick={handleSearch}
							disabled={isSearching}
							size="icon"
							variant="ghost"
							className="h-7 w-7"
						>
							<Search className="h-4 w-4" />
						</Button>
					</div>
				</div>
				<ScrollArea className="h-[400px]">
					<div className="flex h-full flex-col space-y-4">
						<div className="flex-shrink-0 px-0 py-2">
							{/* Search results container removed from here but results logic kept below */}

							<div className="mt-2 flex max-h-32 min-h-[60px] flex-col overflow-y-auto rounded-md border border-dashed p-2">
								{searchResults.length > 0 ? (
									<div className="space-y-1">
										{searchResults.map((searchUser) => {
											const isCurrentUser = user && searchUser.id === user.id;

											return (
												<div
													key={searchUser.id}
													className="flex items-center justify-between rounded bg-gray-50 p-2 dark:bg-gray-800"
												>
													<div className="flex items-center gap-2">
														<Avatar className="h-5 w-5">
															<AvatarFallback className="text-xs">
																{searchUser.username[0].toUpperCase()}
															</AvatarFallback>
														</Avatar>
														<div className="flex items-center gap-1">
															<span className="text-xs font-medium">
																{searchUser.username}
															</span>
															{isCurrentUser && (
																<Badge
																	variant="secondary"
																	className="h-4 px-1 py-0 text-xs"
																>
																	<User className="mr-1 h-2 w-2" />我
																</Badge>
															)}
														</div>
													</div>
													{!isCurrentUser && (
														<Button
															size="sm"
															variant="outline"
															onClick={() =>
																handleSendRequest(searchUser.id.toString())
															}
															disabled={isLoading}
															className="h-6 px-2 text-xs"
															title="添加好友"
														>
															<UserPlus className="h-3 w-3" />
														</Button>
													)}
												</div>
											);
										})}
									</div>
								) : (
									<div className="text-muted-foreground flex flex-1 items-center justify-center text-xs">
										{searchQuery ? '搜索添加好友' : '搜索添加好友'}
									</div>
								)}
							</div>
						</div>

						{/* 好友请求 */}
						{friendRequests.length > 0 && (
							<div className="shrink-0 rounded-2xl border px-2 py-4 shadow-sm">
								<div className="flex items-center gap-2 px-1 pb-2">
									<h4 className="text-sm font-semibold">好友请求</h4>
									<Badge
										variant="secondary"
										className="h-5 px-1.5 text-xs font-normal"
									>
										{friendRequests.length}
									</Badge>
								</div>
								<div className="space-y-1 px-1">
									{friendRequests.map((request) => (
										<div
											key={request.id}
											className="flex items-center justify-between p-2"
										>
											<div className="flex items-center gap-2">
												<Avatar className="h-6 w-6">
													<AvatarFallback className="text-xs">
														{request.requesterUsername?.[0]?.toUpperCase() ||
															'?'}
													</AvatarFallback>
												</Avatar>
												<div>
													<p className="text-sm font-medium">
														{request.requesterUsername || '未知用户'}
													</p>
													<p className="text-muted-foreground text-xs">
														{new Date(request.createdAt).toLocaleDateString()}
													</p>
												</div>
											</div>
											<div className="flex gap-1">
												<Button
													size="sm"
													variant="outline"
													onClick={() => acceptFriendRequest(request.userId)}
													disabled={isLoading}
													className="h-6 px-2 text-xs"
												>
													<Check className="h-3 w-3" />
												</Button>
												<Button
													size="sm"
													variant="outline"
													onClick={() => rejectFriendRequest(request.userId)}
													disabled={isLoading}
													className="h-6 px-2 text-xs"
												>
													<X className="h-3 w-3" />
												</Button>
											</div>
										</div>
									))}
								</div>
							</div>
						)}

						{/* 好友列表 */}
						<div className="min-h-0 flex-1 space-y-2">
							<div className="flex items-center gap-2 px-1">
								<h4 className="text-sm font-semibold">我的好友</h4>
								<Badge
									variant="secondary"
									className="h-5 px-1.5 text-xs font-normal"
								>
									{friends.length}
								</Badge>
							</div>
							<div className="px-1">
								{friends.length === 0 ? (
									<div className="flex flex-col items-center justify-center py-8 text-center">
										<div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 dark:bg-gray-800">
											<Users className="h-6 w-6 text-gray-400" />
										</div>
										<p className="text-muted-foreground text-sm">暂无好友</p>
										<p className="text-muted-foreground mt-1 text-xs">
											搜索用户添加好友吧
										</p>
									</div>
								) : (
									<div className="flex-1 space-y-1 overflow-y-auto">
										{friends.map((friend) => (
											<div
												key={friend.id}
												className="flex items-center justify-between rounded-md p-2 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
											>
												<div className="flex items-center gap-3">
													<Avatar className="h-9 w-9">
														<AvatarFallback className="text-sm">
															{friend.friendUsername?.[0]?.toUpperCase() || '?'}
														</AvatarFallback>
													</Avatar>
													<div>
														<p className="text-sm font-medium">
															{friend.friendUsername || '未知用户'}
														</p>
														<div className="flex items-center gap-1">
															{unreadCounts.get(friend.friendId) ? (
																<span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-500 px-1 text-[10px] font-bold text-white">
																	{unreadCounts.get(friend.friendId)! > 99
																		? '99+'
																		: unreadCounts.get(friend.friendId)}
																</span>
															) : null}
														</div>
													</div>
												</div>
												<div className="flex gap-1">
													<Button
														size="sm"
														variant="ghost"
														onClick={() =>
															handleOpenChat(
																friend.friendId,
																friend.friendUsername || '未知用户'
															)
														}
														className="h-6 w-6 p-0 hover:bg-blue-100 hover:text-blue-600"
														title="发送消息"
													>
														<MessageCircle className="h-4 w-4" />
													</Button>
													<Button
														size="sm"
														variant="ghost"
														onClick={() => {
															setFriendToDelete(friend);
															setDeleteDialogOpen(true);
														}}
														disabled={isLoading}
														className="h-6 w-6 p-0 hover:bg-red-100 hover:text-red-600"
														title="删除好友"
													>
														<UserMinus className="h-4 w-4" />
													</Button>
												</div>
											</div>
										))}
									</div>
								)}
							</div>
						</div>
					</div>
				</ScrollArea>
			</PopoverContent>
			{/* 聊天对话框 */}
			{selectedFriend && (
				<ChatDialog
					open={chatOpen}
					onOpenChange={setChatOpen}
					friendId={selectedFriend.id}
					friendUsername={selectedFriend.username}
				/>
			)}
			{/* 删除好友确认对话框 */}
			<AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>确认删除好友</AlertDialogTitle>
						<AlertDialogDescription>
							确定要删除好友 {friendToDelete?.friendUsername || '未知用户'}{' '}
							吗？此操作无法撤销。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<Button
							variant="outline"
							onClick={() => setDeleteDialogOpen(false)}
						>
							取消
						</Button>
						<Button
							variant="destructive"
							onClick={() => {
								if (friendToDelete) {
									removeFriend(friendToDelete.friendId);
								}
								setDeleteDialogOpen(false);
							}}
						>
							删除
						</Button>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</Popover>
	);
}
