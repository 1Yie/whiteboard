import {
	Bell,
	Check,
	Trash2,
	Info,
	CheckCircle,
	AlertTriangle,
	XCircle,
	MessageSquare,
	Gamepad2,
	Layers,
	Settings,
} from 'lucide-react';
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
	useNotifications,
	type Notification,
	type NotificationType,
	type NotificationCategory,
} from '@/context/notification-context';
import { cn } from '@/lib/utils';
import { useNavigate } from 'react-router-dom';

const getIcon = (type: NotificationType) => {
	switch (type) {
		case 'success':
			return <CheckCircle className="h-4 w-4 text-green-500" />;
		case 'warning':
			return <AlertTriangle className="h-4 w-4 text-amber-500" />;
		case 'error':
			return <XCircle className="h-4 w-4 text-red-500" />;
		case 'info':
		default:
			return <Info className="h-4 w-4 text-blue-500" />;
	}
};

const getCategoryIcon = (category: NotificationCategory) => {
	switch (category) {
		case 'board':
			return <Layers className="h-3 w-3" />;
		case 'guess_draw':
		case 'color_clash':
			return <Gamepad2 className="h-3 w-3" />;
		case 'system':
		default:
			return <Settings className="h-3 w-3" />;
	}
};

const getCategoryLabel = (category: NotificationCategory) => {
	switch (category) {
		case 'board':
			return '无限画布';
		case 'guess_draw':
			return '你猜我画';
		case 'color_clash':
			return '颜色对抗';
		case 'system':
			return '系统通知';
		default:
			return '通知';
	}
};

interface NotificationCenterProps {
	className?: string;
	iconClassName?: string;
	size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function NotificationCenter({
	className,
	iconClassName,
	size = 'icon',
}: NotificationCenterProps) {
	const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll } =
		useNotifications();
	const navigate = useNavigate();

	const handleItemClick = async (notification: Notification) => {
		if (!notification.isRead) {
			markAsRead(notification.id);
		}
		if (notification.link) {
			navigate(notification.link);
		}
	};

	return (
		<Popover>
			<PopoverTrigger
				render={
					<Button
						variant="ghost"
						size={size}
						className={cn(
							'relative',
							!className && 'h-9 w-9 rounded-full',
							className
						)}
					>
						<Bell
							className={cn(
								'h-5 w-5 text-gray-600 dark:text-gray-300',
								iconClassName
							)}
						/>
						{unreadCount > 0 && (
							<span className="absolute top-0 right-0 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white ring-2 ring-white dark:ring-gray-950">
								{unreadCount > 9 ? '9+' : unreadCount}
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
					<div className="flex items-center gap-2">
						<h4 className="text-sm font-semibold">通知中心</h4>
					</div>
					<div className="flex h-8 items-center gap-1">
						{unreadCount > 0 && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => markAllAsRead()}
								className="h-8 px-2 text-xs text-blue-600 hover:bg-blue-50 hover:text-blue-700"
								title="全部标记为已读"
							>
								<Check className="mr-1 h-3 w-3" />
								全部已读
							</Button>
						)}
						{notifications.length > 0 && (
							<Button
								variant="ghost"
								size="sm"
								onClick={() => clearAll()}
								className="h-8 px-2 text-xs text-gray-500 hover:bg-red-50 hover:text-red-600"
								title="清空通知"
							>
								<Trash2 className="h-3.5 w-3.5" />
							</Button>
						)}
					</div>
				</div>

				<ScrollArea className="h-[400px]">
					{notifications.length === 0 ? (
						<div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-gray-500">
							<div className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">
								<MessageSquare className="h-6 w-6 text-gray-400" />
							</div>
							<p className="text-sm">暂无通知</p>
						</div>
					) : (
						<div className="flex flex-col gap-2">
							{notifications.map((notification) => (
								<button
									key={notification.id}
									onClick={() => handleItemClick(notification)}
									className={cn(
										'flex w-full items-start gap-3 rounded-2xl border border-gray-200 bg-cyan-50/30 p-4 text-left transition-colors hover:bg-gray-50 dark:hover:bg-gray-800',
										!notification.isRead && 'bg-blue-50/80 dark:bg-blue-900/10'
									)}
								>
									<div className="mt-0.5 shrink-0">
										{getIcon(notification.type)}
									</div>
									<div className="flex-1 space-y-1">
										<div className="flex items-center justify-between gap-2">
											<p
												className={cn(
													'text-sm leading-none font-medium',
													!notification.isRead
														? 'text-gray-900 dark:text-gray-100'
														: 'text-gray-600 dark:text-gray-400'
												)}
											>
												{notification.title}
											</p>
											<span className="shrink-0 text-[10px] text-gray-400">
												{new Date(notification.createdAt).toLocaleString()}
											</span>
										</div>
										<p className="line-clamp-2 text-xs text-gray-500 dark:text-gray-400">
											{notification.content}
										</p>
										<div className="flex items-center gap-2 pt-1">
											<span className="flex items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-400 dark:bg-gray-800">
												{getCategoryIcon(notification.category)}
												{getCategoryLabel(notification.category)}
											</span>
										</div>
									</div>
									{!notification.isRead && (
										<div className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-500" />
									)}
								</button>
							))}
						</div>
					)}
				</ScrollArea>
			</PopoverContent>
		</Popover>
	);
}
