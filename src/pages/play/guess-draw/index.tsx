import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import {
	AlertDialog,
	AlertDialogPopup,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogDescription,
	AlertDialogFooter,
} from '@/components/ui/alert-dialog';

import { guessDrawApi } from '@/api/guess-draw';
import { SetTitle } from '@/utils/set-title';
import {
	ArrowLeft,
	Plus,
	Search,
	Users,
	Clock,
	Loader2,
	Gamepad2,
	Lock,
	ArrowRight,
	RefreshCw,
	Hash,
} from 'lucide-react';

// 使用API中定义的GuessDrawRoom类型
interface GuessDrawRoom {
	id: string;
	name: string;
	ownerId: string;
	ownerName: string;
	maxPlayers: number;
	currentPlayers: number;
	rounds: number;
	roundTime: number;
	isPrivate: boolean;
	status: 'waiting' | 'playing' | 'finished';
	createdAt: string;
}

function SketchGridBackground() {
	return (
		<div className="fixed inset-0 -z-10 overflow-hidden bg-[#f4f4f5] dark:bg-[#09090b]">
			<div
				className="absolute inset-0 opacity-[0.15] dark:opacity-[0.05]"
				style={{
					backgroundImage:
						'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)',
					backgroundSize: '40px 40px',
				}}
			/>
			<div
				className="absolute inset-0 opacity-[0.05] dark:opacity-[0.02]"
				style={{
					backgroundImage:
						'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)',
					backgroundSize: '8px 8px',
				}}
			/>
		</div>
	);
}

export function GuessDrawRoom() {
	const navigate = useNavigate();

	// 房间列表状态
	const [rooms, setRooms] = useState<GuessDrawRoom[]>([]);
	const [isLoading, setIsLoading] = useState(true);

	// 搜索/加入状态 (来自 JoinGuessDrawRoom)
	const [searchId, setSearchId] = useState('');
	const [isJoining, setIsJoining] = useState(false);

	// 统一错误状态
	const [error, setError] = useState<string | null>(null);

	// 密码弹窗状态
	const [selectedRoom, setSelectedRoom] = useState<GuessDrawRoom | null>(null);
	const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
	const [password, setPassword] = useState('');

	// 获取房间列表
	const fetchRooms = async () => {
		setIsLoading(true);
		setError(null);
		try {
			const response = await guessDrawApi.getRooms();
			console.log('房间列表数据:', response.data?.rooms);
			setRooms(response.data?.rooms || []);
		} catch (err) {
			setError('获取房间列表失败');
			console.error(err);
		} finally {
			setIsLoading(false);
		}
	};

	// 列表点击加入
	const handleListJoin = async (room: GuessDrawRoom) => {
		if (room.isPrivate) {
			setSelectedRoom(room);
			setIsPasswordDialogOpen(true);
			return;
		}

		setIsJoining(true);
		setError(null);

		try {
			const response = await guessDrawApi.joinRoom(room.id);

			if (
				response.data &&
				response.data.success &&
				'data' in response.data &&
				response.data.data
			) {
				navigate(`/room/guess-draw/${response.data.data.roomId}`);
			} else if (response.error) {
				console.log('Join Error:', response.error.value);

				const errData = response.error.value as { message?: string };

				setError(errData.message || '加入房间失败');
			} else {
				setError('加入房间失败');
			}
		} catch (err) {
			setError('网络请求失败，请检查连接');
			console.error('System Error:', err);
		} finally {
			setIsJoining(false);
		}
	};

	// 搜索 ID 直接加入
	const handleDirectJoin = async () => {
		if (!searchId.trim()) return;

		setIsJoining(true);
		setError(null);

		try {
			const response = await guessDrawApi.joinRoom(searchId.trim());
			if (
				response.data &&
				response.data.success &&
				'data' in response.data &&
				response.data.data
			) {
				navigate(`/room/guess-draw/${response.data.data.roomId}`);
			} else if (response.error) {
				console.error('Join Error:', response.error.value);
				const errData = response.error.value as { message?: string };
				setError(errData.message || '加入房间失败：房间不存在或已满');
			} else {
				setError('加入房间失败');
			}
		} catch (err) {
			setError('加入请求失败，请检查网络');
			console.error('System Error:', err);
		} finally {
			setIsJoining(false);
		}
	};

	const handleJoinWithPassword = async () => {
		if (!selectedRoom || !password.trim()) return;

		setIsJoining(true);
		setError(null);
		try {
			const response = await guessDrawApi.joinRoom(
				selectedRoom.id,
				password.trim()
			);

			if (
				response.data &&
				response.data.success &&
				'data' in response.data &&
				response.data.data
			) {
				navigate(`/room/guess-draw/${response.data.data.roomId}`);
			} else if (response.error) {
				console.error('Join Error:', response.error.value);
				const errData = response.error.value as { message?: string };
				setError(errData.message || '密码错误或加入房间失败');
			} else {
				setError('密码错误或加入房间失败');
			}
		} catch (error) {
			console.error('加入房间失败:', error);
			setError('加入房间失败');
		} finally {
			setIsJoining(false);
			setIsPasswordDialogOpen(false);
			setPassword('');
			setSelectedRoom(null);
		}
	};

	const handleCreateRoom = () => {
		navigate('/room/guess-draw/create');
	};

	useEffect(() => {
		fetchRooms();
	}, []);

	// 辅助函数：获取状态对应的样式
	const getStatusConfig = (status: GuessDrawRoom['status']) => {
		switch (status) {
			case 'waiting':
				return {
					label: '等待加入',
					className:
						'bg-white text-zinc-900 border-zinc-900 dark:bg-zinc-800 dark:text-zinc-100 dark:border-zinc-700',
					icon: <Users className="mr-1 h-3 w-3" />,
				};
			case 'playing':
				return {
					label: '进行中',
					className:
						'bg-zinc-900 text-white border-transparent dark:bg-white dark:text-black',
					icon: <Gamepad2 className="mr-1 h-3 w-3" />,
				};
			default:
				return {
					label: '已结束',
					className:
						'bg-zinc-100 text-zinc-500 border-zinc-200 dark:bg-zinc-900 dark:text-zinc-500 dark:border-zinc-800',
					icon: <Clock className="mr-1 h-3 w-3" />,
				};
		}
	};

	return (
		<div className="relative min-h-screen">
			<SetTitle title="你猜我画 - 游戏大厅" />
			<SketchGridBackground />

			{/* 顶部导航栏 */}
			<header className="sticky top-0 z-10 border-b bg-white/90 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-8 dark:border-zinc-800 dark:bg-zinc-900/90">
				<div className="mx-auto flex max-w-7xl items-center justify-between">
					<div className="flex items-center gap-4">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => navigate('/room')}
							className="text-gray-600 dark:text-zinc-400"
						>
							<ArrowLeft className="mr-1 h-4 w-4" /> 返回大厅
						</Button>
						<div className="flex items-center gap-2 border-l pl-4 dark:border-zinc-800">
							<Gamepad2 className="h-5 w-5 text-gray-900 dark:text-zinc-100" />
							<h1 className="text-lg font-bold text-gray-900 dark:text-zinc-100">
								你猜我画
							</h1>
						</div>
					</div>

					<div className="flex items-center gap-3">
						<Button
							variant="ghost"
							size="sm"
							onClick={fetchRooms}
							disabled={isLoading}
							className="text-gray-600 hover:bg-gray-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
						>
							<RefreshCw
								className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
							/>
							刷新
						</Button>
						<Button
							onClick={handleCreateRoom}
							size="sm"
							className="bg-black text-white hover:bg-gray-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
						>
							<Plus className="mr-1 h-4 w-4" />
							创建房间
						</Button>
					</div>
				</div>
			</header>

			<main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
				{/* 标题区与搜索栏*/}
				<div className="mb-12 flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<h2 className="text-4xl font-black tracking-tighter text-zinc-900 uppercase italic dark:text-zinc-100">
							房间列表
						</h2>
						<div className="mt-2 flex items-center gap-2 text-sm font-bold tracking-widest text-zinc-500 uppercase">
							<span>创意竞技场</span>
							<span className="h-1 w-1 rounded-full bg-zinc-300" />
							<span>在线: {rooms.length}</span>
						</div>
					</div>

					<div className="group flex w-full max-w-sm items-center gap-0 overflow-hidden border-2 border-zinc-900 bg-white p-1 transition-all focus-within:shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:border-zinc-700 dark:bg-zinc-950 dark:focus-within:shadow-[4px_4px_0px_0px_rgba(255,255,255,0.1)]">
						<div className="relative flex-1">
							<Hash className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-300 transition-colors group-focus-within:text-zinc-900" />
							<Input
								placeholder="输入房间 ID..."
								className="h-10 border-none bg-transparent pl-10 font-bold shadow-none focus-visible:ring-0 dark:text-zinc-100"
								value={searchId}
								onChange={(e) => setSearchId(e.target.value)}
								onKeyDown={(e) => e.key === 'Enter' && handleDirectJoin()}
							/>
						</div>
						<Button
							variant="default"
							onClick={handleDirectJoin}
							disabled={!searchId.trim() || isJoining}
							className="h-10 rounded-none bg-zinc-900 px-6 text-xs font-black tracking-tighter uppercase dark:bg-zinc-100 dark:text-zinc-900"
						>
							{isJoining ? <Loader2 className="animate-spin" /> : '搜索'}
						</Button>
					</div>
				</div>

				{/* 错误提示 */}
				{error && (
					<Alert
						variant="error"
						className="mb-6 rounded-none border-2 border-red-600 bg-red-50 font-bold dark:bg-red-950/20"
					>
						<p className="text-sm">{error}</p>
					</Alert>
				)}

				{/* 内容区 */}
				{isLoading && rooms.length === 0 ? (
					<div className="flex h-96 flex-col items-center justify-center">
						<div className="h-12 w-12 animate-spin rounded-none border-4 border-zinc-900 border-t-transparent dark:border-zinc-100"></div>
					</div>
				) : rooms.length === 0 ? (
					<div className="flex flex-col items-center justify-center rounded-none border-2 border-zinc-200 bg-white/50 py-32 text-center backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-900/30">
						<Search className="mb-4 h-12 w-12 text-zinc-200" />
						<h3 className="text-xl font-black text-zinc-900 uppercase dark:text-zinc-100">
							暂无房间
						</h3>
					</div>
				) : (
					<div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
						{rooms.map((room) => {
							const statusConfig = getStatusConfig(room.status);
							// const isFull = room.currentPlayers >= room.maxPlayers;

							return (
								<div
									key={room.id}
									onClick={() => handleListJoin(room)}
									className="group relative flex cursor-pointer flex-col border-2 border-zinc-900 bg-white p-6 transition-all hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[10px_10px_0px_0px_rgba(0,0,0,1)] dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-100 dark:hover:shadow-[10px_10px_0px_0px_rgba(255,255,255,0.05)]"
								>
									{/* 头部：名称与状态 */}
									<div className="mb-8 flex items-start justify-between">
										<div className="min-w-0 pr-2">
											<h3
												className="truncate text-xl leading-tight font-black tracking-tighter text-zinc-900 uppercase dark:text-zinc-100"
												title={room.name}
											>
												{room.name}
											</h3>
											<div className="mt-1 font-mono text-[10px] font-bold tracking-widest text-zinc-400 uppercase">
												ID: {room.id}
											</div>
										</div>
										<div className="flex shrink-0 flex-col items-end gap-2">
											{room.isPrivate && (
												<div className="flex items-center border-2 border-zinc-900 bg-zinc-200 px-2 py-1 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
													<Lock className="mr-1 h-3 w-3" />
													<span className="text-[10px] font-black tracking-widest uppercase">
														私有房间
													</span>
												</div>
											)}
											<div
												className={`flex items-center justify-center border-2 px-2 py-1 text-[10px] font-black tracking-widest uppercase ${statusConfig.className}`}
											>
												{statusConfig.label}
											</div>
										</div>
									</div>

									{/* 数据统计栏 */}
									<div className="mb-8 grid grid-cols-3 gap-0 border-2 border-zinc-900 dark:border-zinc-700">
										<div className="flex flex-col items-center justify-center border-r-2 border-zinc-900 p-2 dark:border-zinc-700">
											<span className="text-[9px] font-black tracking-tighter text-zinc-400 uppercase">
												尺寸
											</span>
											<span className="font-mono text-sm font-black text-zinc-800 dark:text-zinc-100">
												{room.currentPlayers}/{room.maxPlayers}
											</span>
										</div>
										<div className="flex flex-col items-center justify-center border-r-2 border-zinc-900 p-2 dark:border-zinc-700">
											<span className="text-[9px] font-black tracking-tighter text-zinc-400 uppercase">
												回合
											</span>
											<span className="font-mono text-sm font-black text-zinc-800 dark:text-zinc-100">
												{room.rounds}
											</span>
										</div>
										<div className="flex flex-col items-center justify-center p-2">
											<span className="text-[9px] font-black tracking-tighter text-zinc-400 uppercase">
												时间
											</span>
											<span className="font-mono text-sm font-black text-zinc-800 dark:text-zinc-100">
												{room.roundTime}s
											</span>
										</div>
									</div>

									{/* 底部：房主与按钮 */}
									<div className="mt-auto flex items-center justify-between border-t-2 border-zinc-50 pt-4 dark:border-zinc-800">
										<div className="flex flex-col">
											<span className="mb-1 text-[8px] leading-none font-black tracking-widest text-zinc-400 uppercase">
												Created by
											</span>
											<span className="truncate text-xs font-black tracking-tighter text-zinc-600 uppercase dark:text-zinc-400">
												{room.ownerName}
											</span>
										</div>
										<div className="flex h-10 w-10 items-center justify-center bg-zinc-900 text-white shadow-lg transition-transform group-hover:translate-x-1 dark:bg-zinc-100 dark:text-zinc-900">
											<ArrowRight size={20} />
										</div>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</main>

			{/* 密码输入弹窗 */}
			<AlertDialog
				open={isPasswordDialogOpen}
				onOpenChange={setIsPasswordDialogOpen}
			>
				<AlertDialogPopup>
					<AlertDialogHeader>
						<AlertDialogTitle>加入私密房间</AlertDialogTitle>
						<AlertDialogDescription>
							房间 ID #{selectedRoom?.id} 需要密码才能加入。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<div className="px-6 py-4">
						<Input
							type="password"
							placeholder="输入房间密码"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							onKeyDown={(e) => e.key === 'Enter' && handleJoinWithPassword()}
						/>
					</div>
					<AlertDialogFooter>
						<Button
							variant="outline"
							onClick={() => setIsPasswordDialogOpen(false)}
						>
							取消
						</Button>
						<Button
							onClick={handleJoinWithPassword}
							disabled={!password.trim() || isJoining}
						>
							{isJoining ? (
								<>
									<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									加入中
								</>
							) : (
								'加入房间'
							)}
						</Button>
					</AlertDialogFooter>
				</AlertDialogPopup>
			</AlertDialog>
		</div>
	);
}
