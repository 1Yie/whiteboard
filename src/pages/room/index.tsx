import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '@/context/notification-context';
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
	Pen,
	Palette,
	Slack,
	ArrowLeft,
	LogOut,
	Settings,
	Check,
	User,
} from 'lucide-react';
import { useAuth } from '../../context/auth-context';
import { NotificationCenter } from '@/components/notification-center';
import { FriendsPopover } from '@/components/friends-popover';

type RoomType = 'whiteboard' | 'guess-draw' | 'color-clash';

interface RoomConfig {
	id: RoomType;
	title: string;
	description: string;
	icon: React.ElementType;
	iconColor: string;
	features: string[];
	buttonText: string;
	path: string;
	shadowGlow: string;
}

const ROOM_CONFIGS: RoomConfig[] = [
	{
		id: 'whiteboard',
		title: '白板协作',
		description: '多人实时协作的白板，支持绘制、文本、形状等元素。',
		icon: Pen,
		iconColor: 'text-blue-600',
		features: ['实时同步绘制', '多用户协作', '撤销/撤回功能'],
		buttonText: '进入无限画布',
		path: '/room/whiteboard',
		shadowGlow: 'hover:shadow-blue-500/20',
	},
	{
		id: 'guess-draw',
		title: '当代“毕加索”',
		description: '有趣的猜画游戏，通过绘制和猜测来娱乐和交流。',
		icon: Palette,
		iconColor: 'text-green-600',
		features: ['趣味猜画模式', '多人实时互动', '计分排名系统'],
		buttonText: '进入你画我猜',
		path: '/room/guess-draw',
		shadowGlow: 'hover:shadow-green-500/20',
	},
	{
		id: 'color-clash',
		title: '发奋“涂”墙',
		description: '实时多人颜色占领游戏，抢占更多画布空间获胜。',
		icon: Slack,
		iconColor: 'text-red-400',
		features: ['实时颜色占领', '多人在线对战', '计分排名系统'],
		buttonText: '进入颜色对抗',
		path: '/room/color-clash',
		shadowGlow: 'hover:shadow-red-500/20',
	},
];

function BackgroundDecor() {
	return (
		<div className="fixed inset-0 -z-10 overflow-hidden">
			{/* 基础背景 */}
			<div className="absolute inset-0 bg-gray-50 dark:bg-[#0a0a0c]" />

			{/* 动态炫光位置 */}
			<div className="absolute -top-[10%] -left-[10%] h-[60%] w-[60%] rounded-full bg-blue-400/10 blur-[120px] dark:bg-blue-600/5" />
			<div className="absolute top-[20%] -right-[10%] h-[50%] w-[50%] rounded-full bg-purple-400/10 blur-[100px] dark:bg-purple-600/5" />
			<div className="absolute -bottom-[10%] left-[20%] h-[40%] w-[50%] rounded-full bg-emerald-400/10 blur-[80px] dark:bg-emerald-600/5" />

			{/* 微弱网格点纹理 */}
			<div
				className="absolute inset-0 opacity-[0.1] dark:opacity-[0.2]"
				style={{
					backgroundImage: `radial-gradient(#4f4f4f 0.5px, transparent 0.5px)`,
					backgroundSize: '24px 24px',
				}}
			/>
		</div>
	);
}

function RoomCard({
	config,
	onClick,
}: {
	config: RoomConfig;
	onClick: (path: string) => void;
}) {
	const { icon: Icon } = config;

	return (
		<Card
			className={`group relative flex cursor-pointer flex-col border-white/40 bg-white/70 backdrop-blur-md transition-all duration-300 hover:-translate-y-2 hover:border-gray-300 hover:shadow-2xl dark:border-gray-800/50 dark:bg-gray-900/70 ${config.shadowGlow}`}
			onClick={() => onClick(config.path)}
		>
			<CardHeader>
				<CardTitle className="flex items-center gap-3 text-xl">
					<div
						className={`rounded-lg bg-gray-50 p-2 transition-all duration-500 group-hover:scale-110 group-hover:rotate-[8deg] dark:bg-gray-800`}
					>
						<Icon className={`h-8 w-8 ${config.iconColor}`} />
					</div>
					<span className="font-bold text-gray-900 dark:text-gray-100">
						{config.title}
					</span>
				</CardTitle>
				<CardDescription className="min-h-12 text-sm leading-relaxed">
					{config.description}
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-1 flex-col gap-6">
				<div className="space-y-3">
					{config.features.map((feature, index) => (
						<div
							key={index}
							className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400"
						>
							<div className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500/10">
								<Check className="h-3 w-3 text-green-600 dark:text-green-400" />
							</div>
							{feature}
						</div>
					))}
				</div>
				<Button
					className="relative mt-auto overflow-hidden font-semibold transition-all active:scale-95"
					size="lg"
				>
					<span className="relative z-10">{config.buttonText}</span>
					{/* 扫光动画 */}
					<div className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
				</Button>
			</CardContent>
		</Card>
	);
}

export function RoomPage() {
	const navigate = useNavigate();
	const { user, logout } = useAuth();
	const { fetchNotifications } = useNotifications();

	useEffect(() => {
		//Initial fetch
		fetchNotifications();

		// Poll every 30 seconds
		const intervalId = setInterval(() => {
			fetchNotifications();
		}, 30000);

		return () => clearInterval(intervalId);
	}, [fetchNotifications]);

	const handleSettings = () => {
		navigate('/settings');
	};

	const handleLogout = async () => {
		await logout();
		navigate('/');
	};

	return (
		<div className="relative min-h-screen selection:bg-blue-100">
			<BackgroundDecor />

			<header className="sticky top-0 z-10 border-b bg-white px-4 py-3 sm:px-6 lg:px-8 dark:bg-gray-800">
				<div className="mx-auto flex max-w-7xl items-center justify-between">
					<div className="flex items-center gap-4">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => navigate('/')}
							className="text-gray-600 dark:text-gray-400"
						>
							<ArrowLeft className="mr-1 h-4 w-4" />
							返回首页
						</Button>
						<div className="flex items-center gap-2 border-l pl-4">
							<svg
								className="h-5 w-5 text-gray-900 dark:text-gray-100"
								fill="none"
								stroke="currentColor"
								viewBox="0 0 24 24"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeWidth={2}
									d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
								/>
							</svg>
							<h1 className="text-lg font-bold text-gray-900 dark:text-gray-100">
								房间选择
							</h1>
						</div>
					</div>
					<div className="flex items-center gap-3">
						{user && (
							<span className="flex items-center gap-2 rounded-lg bg-gray-100 px-2 py-1 text-sm text-gray-700 dark:text-gray-300">
								<User className="h-4 w-4" />
								{user.name}
							</span>
						)}

						<div className="flex items-center gap-1">
							<FriendsPopover
								size="sm"
								className="bg-gray-100 px-2 py-1 text-gray-600 hover:bg-gray-200 dark:text-gray-400"
								iconClassName="h-4 w-4 text-gray-600 dark:text-gray-400"
							/>
							<NotificationCenter
								size="sm"
								className="bg-gray-100 px-2 py-1 text-gray-600 hover:bg-gray-200 dark:text-gray-400"
								iconClassName="h-4 w-4 text-gray-600 dark:text-gray-400"
							/>
							<Button
								variant="ghost"
								size="sm"
								onClick={handleSettings}
								className="bg-gray-100 px-2 py-1 text-gray-600 hover:bg-gray-200 dark:text-gray-400"
							>
								<Settings className="h-4 w-4" />
							</Button>

							<Button
								variant="ghost"
								size="sm"
								onClick={handleLogout}
								className="bg-gray-100 px-2 py-1 text-red-400 hover:bg-gray-200 dark:text-gray-400"
							>
								<LogOut className="h-4 w-4" />
							</Button>
						</div>
					</div>
				</div>
			</header>

			{/* 内容区域 */}
			<main className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
				<div className="relative mb-16 text-center">
					<h2 className="text-2xl font-black tracking-tight text-gray-900 sm:text-4xl dark:text-white">
						准备好
						<span className="bg-linear-to-r from-blue-600 to-purple-500 bg-clip-text text-transparent">
							开始
						</span>
						了吗？
					</h2>
					<p className="mx-auto mt-6 max-w-2xl text-lg font-medium text-gray-500 dark:text-gray-400">
						{user
							? `${user.name}，开始你的创作之旅吧！`
							: '请先登录以访问房间功能。'}
					</p>
				</div>

				<div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3">
					{ROOM_CONFIGS.map((config) => (
						<RoomCard
							key={config.id}
							config={config}
							onClick={(path) => navigate(path)}
						/>
					))}
				</div>
			</main>
		</div>
	);
}
