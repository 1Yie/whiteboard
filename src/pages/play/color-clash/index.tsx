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
import { colorClashApi } from '@/api/color-clash';
import { SetTitle } from '@/utils/set-title';
import type { ColorClashRoom } from '@/api/color-clash';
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
	User,
	Hash,
	Asterisk,
	Trophy,
} from 'lucide-react';

function ClashBackground() {
	return (
		<div className="fixed inset-0 -z-10 overflow-hidden">
			<div className="absolute inset-0 bg-slate-50 dark:bg-[#060608]" />

			<div className="absolute -top-[10%] -left-[10%] h-[50%] w-[50%] rounded-full bg-blue-500/10 blur-[120px] dark:bg-blue-600/5" />

			<div className="absolute -right-[10%] -bottom-[10%] h-[50%] w-[50%] rounded-full bg-rose-500/10 blur-[120px] dark:bg-rose-600/5" />

			<div
				className="absolute inset-0 opacity-[0.05] dark:opacity-[0.1]"
				style={{
					backgroundImage: `radial-gradient(circle, #000 1px, transparent 1px)`,
					backgroundSize: '32px 32px',
				}}
			/>
		</div>
	);
}

export function ColorClashRoom() {
	const navigate = useNavigate();
	const [rooms, setRooms] = useState<ColorClashRoom[]>([]);
	const [isLoading, setIsLoading] = useState(true);
	const [isJoining, setIsJoining] = useState(false);
	const [searchId, setSearchId] = useState('');
	const [error, setError] = useState<string | null>(null);
	const [selectedRoom, setSelectedRoom] = useState<ColorClashRoom | null>(null);
	const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
	const [password, setPassword] = useState('');

	useEffect(() => {
		loadRooms();
	}, []);

	const loadRooms = async (showLoading = true) => {
		if (showLoading) {
			setIsLoading(true);
		}
		setError(null);
		try {
			const response = await colorClashApi.getRooms();
			if (response.success && response.data) {
				const roomsWithDate = response.data.map((room) => ({
					...room,
					createdAt: room.createdAt ? new Date(room.createdAt) : null,
				}));
				setRooms(roomsWithDate);
			} else {
				setError('获取房间列表失败');
			}
		} catch (error) {
			console.error('获取房间列表失败:', error);
			setError('获取房间列表失败');
		} finally {
			if (showLoading) {
				setIsLoading(false);
			}
		}
	};

	const handleJoinRoom = async (room: ColorClashRoom) => {
		if (room.isPrivate) {
			setSelectedRoom(room);
			setIsPasswordDialogOpen(true);
			return;
		}

		setIsJoining(true);
		setError(null);
		try {
			const response = await colorClashApi.joinRoom(room.id);
			if (response.success) {
				navigate(`/room/color-clash/${room.id}`);
			} else {
				setError(response.error?.message || '加入房间失败');
			}
		} catch (error) {
			console.error('加入房间失败:', error);
			setError('加入房间失败');
		} finally {
			setIsJoining(false);
		}
	};

	const handleDirectJoin = async () => {
		if (!searchId.trim()) return;
		setIsJoining(true);
		setError(null);
		try {
			const response = await colorClashApi.joinRoom(searchId.trim());
			if (response.success) {
				navigate(`/room/color-clash/${searchId.trim()}`);
			} else {
				setError(response.error?.message || '加入房间失败：房间不存在或已满');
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
			const response = await colorClashApi.joinRoom(
				selectedRoom.id,
				password.trim()
			);
			if (response.success) {
				navigate(`/room/color-clash/${selectedRoom.id}`);
			} else {
				setError(response.error?.message || '密码错误或加入房间失败');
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
		navigate('/room/color-clash/create');
	};

	const getStatusConfig = (status: string) => {
		switch (status) {
			case 'waiting':
				return {
					label: '未开始',
					className: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
					glow: 'group-hover:border-emerald-500/50',
					icon: <Users className="mr-1 h-3 w-3" />,
				};
			case 'playing':
				return {
					label: '游戏中',
					className: 'bg-blue-500/10 text-blue-600 border-blue-500/20',
					glow: 'group-hover:border-blue-500/50',
					icon: <Gamepad2 className="mr-1 h-3 w-3" />,
				};
			default:
				return {
					label: '已结束',
					className: 'bg-gray-100 text-gray-600 border-gray-200',
					glow: '',
					icon: <Clock className="mr-1 h-3 w-3" />,
				};
		}
	};

	return (
		<div className="relative min-h-screen">
			<SetTitle title="颜色对抗 - 游戏大厅" />
			<ClashBackground />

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

			{/* 顶部导航栏 */}
			<header className="sticky top-0 z-10 border-b bg-white px-4 py-3 sm:px-6 lg:px-8">
				<div className="mx-auto flex max-w-7xl items-center justify-between">
					<div className="flex items-center gap-4">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => navigate('/room')}
							className="text-gray-600"
						>
							<ArrowLeft className="mr-1 h-4 w-4" /> 返回大厅
						</Button>
						<div className="flex items-center gap-2 border-l pl-4">
							<Gamepad2 className="h-5 w-5 text-gray-900" />
							<h1 className="text-lg font-bold text-gray-900">颜色对抗</h1>
						</div>
					</div>

					<div className="flex items-center gap-3">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => loadRooms()}
							disabled={isLoading}
							className="text-gray-600 hover:bg-gray-100"
						>
							<RefreshCw
								className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
							/>
							刷新
						</Button>
						<Button
							onClick={handleCreateRoom}
							size="sm"
							className="bg-black text-white hover:bg-gray-800"
						>
							<Plus className="mr-1 h-4 w-4" />
							创建房间
						</Button>
					</div>
				</div>
			</header>

			<main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
				{/* 标题区与胶囊搜索栏 */}
				<div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<h2 className="flex items-center gap-3 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
							战场中心 <Trophy className="h-6 w-6 text-amber-500" />
						</h2>
						<div className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-500">
							<span>挑选领地或开启征服</span>
							<span className="text-slate-300">|</span>
							<span className="rounded-full border border-white/40 bg-white/50 px-2.5 py-0.5 text-xs text-slate-700 shadow-sm">
								在线: <span className="font-black">{rooms.length}</span>
							</span>
						</div>
					</div>

					<div className="flex w-full max-w-sm items-center gap-2 rounded-2xl border border-white/60 bg-white/40 p-1.5 shadow-sm backdrop-blur-md">
						<div className="relative flex-1">
							<Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
							<Input
								placeholder="输入 ID 快速降临..."
								className="border-none bg-transparent pl-9 shadow-none focus-visible:ring-0"
								value={searchId}
								onChange={(e) => setSearchId(e.target.value)}
								onKeyDown={(e) => e.key === 'Enter' && handleDirectJoin()}
							/>
						</div>
						<Button
							onClick={handleDirectJoin}
							disabled={!searchId.trim() || isJoining}
							size="sm"
							className="rounded-xl bg-slate-900 px-4 text-xs font-bold transition-all active:scale-95"
						>
							{isJoining ? (
								<Loader2 className="h-3 w-3 animate-spin" />
							) : (
								'加入'
							)}
						</Button>
					</div>
				</div>

				{/* 错误提示 */}
				{error && (
					<Alert
						variant="error"
						className="mb-6 rounded-2xl border-rose-100 bg-rose-50 text-rose-600"
					>
						<p className="text-sm font-bold">{error}</p>
					</Alert>
				)}

				{/* 内容区 */}
				{isLoading && rooms.length === 0 ? (
					<div className="flex h-64 items-center justify-center rounded-3xl bg-white/30 backdrop-blur-md">
						<Loader2 className="h-8 w-8 animate-spin text-slate-400" />
					</div>
				) : rooms.length === 0 ? (
					<div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 bg-white/20 py-24 backdrop-blur-sm">
						<div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm">
							<Search className="h-8 w-8 text-slate-300" />
						</div>
						<h3 className="text-center text-xl font-bold text-slate-900">
							空无一人的前线
						</h3>
						<p className="mt-2 text-center text-slate-500">
							当前没有活动对局。您可以发起一场挑战！
						</p>
					</div>
				) : (
					<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
						{rooms.map((room) => {
							const statusConfig = getStatusConfig(room.status);

							return (
								<div
									key={room.id}
									onClick={() => handleJoinRoom(room)}
									className={`group border-gray relative flex cursor-pointer flex-col rounded-[28px] border bg-white/60 p-5 shadow-[0_8px_30px_rgb(0,0,0,0.02)] backdrop-blur-md transition-all duration-300 hover:-translate-y-2 hover:bg-white/80 hover:shadow-xl ${statusConfig.glow}`}
								>
									{/* 头部：名称与状态 */}
									<div className="mb-6 flex items-start justify-between">
										<div className="min-w-0 flex-1 pr-2">
											<div className="mb-1.5 flex items-center gap-2">
												<h3 className="truncate text-lg font-black tracking-tight text-slate-900">
													{room.name}
												</h3>
												{room.isPrivate && (
													<Lock size={14} className="shrink-0 text-amber-500" />
												)}
											</div>
											<div className="flex items-center gap-1 font-mono text-sm font-bold tracking-tighter text-slate-400 uppercase">
												<Hash size={10} /> {room.id}
											</div>
										</div>
										<div
											className={`flex items-center rounded-full border px-2.5 py-1 text-[10px] font-black tracking-wider uppercase shadow-sm transition-colors ${statusConfig.className}`}
										>
											{statusConfig.icon}
											{statusConfig.label}
										</div>
									</div>

									{/* 数据卡片区域 */}
									<div className="mb-6 grid grid-cols-4 gap-2 rounded-2xl border border-slate-100/50 bg-slate-50/50 p-3 dark:bg-white/5">
										<div className="col-span-1 flex flex-col items-center">
											<span className="text-[9px] font-bold tracking-tight text-slate-400 uppercase">
												人数
											</span>
											<span className="text-xs font-black text-slate-700 dark:text-zinc-300">
												{room.currentPlayers}/{room.maxPlayers}
											</span>
										</div>

										<div className="col-span-1 flex flex-col items-center border-x border-slate-200/50">
											<span className="text-[9px] font-bold tracking-tight text-slate-400 uppercase">
												时长
											</span>
											<span className="text-xs font-black text-slate-700 dark:text-zinc-300">
												{Math.floor(room.gameTime / 60)}m
											</span>
										</div>

										<div className="col-span-2 flex flex-col items-center">
											<span className="text-[9px] font-bold tracking-tight text-slate-400 uppercase">
												规格
											</span>
											<span className="flex items-center gap-0.5 text-xs font-black text-slate-700 dark:text-zinc-300">
												{room.canvasWidth}
												<span className="text-[10px] font-normal text-slate-400 opacity-70">
													<Asterisk className="h-3 w-3" />
												</span>
												{room.canvasHeight}
											</span>
										</div>
									</div>

									{/* 底部：房主与按钮 */}
									<div className="mt-auto flex items-center justify-between border-t border-slate-100/50 pt-4">
										<div className="flex items-center gap-2 overflow-hidden">
											<div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
												<User size={14} className="text-slate-400" />
											</div>
											<span className="truncate text-xs font-bold text-slate-500">
												{room.ownerName}
											</span>
										</div>

										<div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg transition-transform group-hover:scale-110 active:scale-95">
											<ArrowRight size={16} />
										</div>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</main>
		</div>
	);
}
