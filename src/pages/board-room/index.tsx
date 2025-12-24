import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { boardApi, type BoardRoom } from '../../api/board';
import { useAuth } from '../../context/auth-context';
import {
	AlertDialog,
	AlertDialogClose,
	AlertDialogDescription,
	AlertDialogPopup,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
	ArrowLeft,
	Plus,
	RefreshCw,
	Lock,
	User,
	Trash2,
	ShieldCheck,
	Calendar,
	Search,
	Loader2,
} from 'lucide-react';
import { BoardStats } from './board-stats';

function BackgroundDecor() {
	return (
		<div className="fixed inset-0 -z-10 overflow-hidden">
			<div className="absolute inset-0 bg-[#fdfdfe] dark:bg-[#08080a]" />

			<div className="absolute -top-[20%] -right-[10%] h-[70%] w-[80%] -rotate-12 transform bg-linear-to-br from-orange-100/30 to-rose-100/20 blur-[100px] dark:from-orange-900/10 dark:to-transparent" />

			<div className="absolute -bottom-[10%] -left-[10%] h-[60%] w-[70%] rotate-12 transform bg-linear-to-tr from-indigo-100/30 to-blue-50/20 blur-[100px] dark:from-indigo-900/10 dark:to-transparent" />

			<div
				className="absolute inset-0 opacity-[0.03] dark:opacity-[0.05]"
				style={{
					backgroundImage: `linear-gradient(90deg, #000 1px, transparent 1px), linear-gradient(#000 1px, transparent 1px)`,
					backgroundSize: '40px 40px',
				}}
			/>
		</div>
	);
}

export function WhiteboardPage() {
	const navigate = useNavigate();
	const { user } = useAuth();

	const [rooms, setRooms] = useState<BoardRoom[]>([]);
	const [loading, setLoading] = useState(true);
	const [alertMessage, setAlertMessage] = useState('');
	const [isAlertOpen, setIsAlertOpen] = useState(false);
	const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
	const [roomToDelete, setRoomToDelete] = useState<string | null>(null);
	const [roomNameToDelete, setRoomNameToDelete] = useState<string>('');
	const [isJoinDialogOpen, setIsJoinDialogOpen] = useState(false);
	const [joinRoomId, setJoinRoomId] = useState<string>('');
	const [joinPassword, setJoinPassword] = useState('');
	const [searchId, setSearchId] = useState('');
	const [isSearching, setIsSearching] = useState(false);

	const [userStats, setUserStats] = useState({
		totalStrokes: 0,
		todayStrokes: 0,
		totalPixels: 0,
		todayPixels: 0,
	});

	const fetchRooms = useCallback(async () => {
		try {
			setLoading(true);
			const data = await boardApi.getRooms();
			setRooms(data);
			const stats = await boardApi.getUserStats();
			setUserStats(stats);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		fetchRooms();
	}, [fetchRooms]);

	const handleEnterRoom = (roomId: string) => {
		const room = rooms.find((r) => r.id === roomId);
		if (room?.isPrivate) {
			setJoinRoomId(roomId);
			setIsJoinDialogOpen(true);
		} else {
			navigate(`/room/whiteboard/${roomId}`);
		}
	};

	const handleJoinRoom = async () => {
		try {
			await boardApi.joinRoom(joinRoomId, joinPassword);
			sessionStorage.setItem(`room_auth_${joinRoomId}`, 'true');
			setIsJoinDialogOpen(false);
			setJoinPassword('');
			navigate(`/room/whiteboard/${joinRoomId}`);
		} catch (error) {
			setAlertMessage(error instanceof Error ? error.message : '加入房间失败');
			setIsAlertOpen(true);
		}
	};

	const handleDirectJoin = async () => {
		if (!searchId.trim()) return;
		setIsSearching(true);

		// 1. 尝试先在本地列表查找
		const existingRoom = rooms.find((r) => r.id === searchId.trim());
		if (existingRoom) {
			setIsSearching(false);
			handleEnterRoom(existingRoom.id);
			return;
		}

		// 2. 如果本地未找到，调用接口获取房间信息以检查是否存在及是否加密
		try {
			const room = await boardApi.getRoom(searchId.trim());
			setIsSearching(false);

			if (room.isPrivate) {
				setJoinRoomId(room.id);
				setIsJoinDialogOpen(true);
			} else {
				// 非加密房间直接跳转
				navigate(`/room/whiteboard/${room.id}`);
			}
		} catch {
			setIsSearching(false);
			setAlertMessage('未找到该房间，请检查房间 ID 是否正确');
			setIsAlertOpen(true);
		}
	};

	const handleDeleteRoom = async (e: React.MouseEvent, roomId: string) => {
		e.stopPropagation();
		if (roomId === 'default-room') {
			setAlertMessage('默认房间不可删除');
			setIsAlertOpen(true);
			return;
		}
		setRoomToDelete(roomId);
		setRoomNameToDelete(rooms.find((r) => r.id === roomId)?.name || '');
		setIsConfirmDeleteOpen(true);
	};

	const confirmDeleteRoom = async () => {
		if (roomToDelete) {
			await boardApi.deleteRoom(roomToDelete);
			setRooms((prev) => prev.filter((r) => r.id !== roomToDelete));
			setRoomToDelete(null);
		}
		setIsConfirmDeleteOpen(false);
	};

	const renderRoomCreatedAt = (room: BoardRoom) => {
		if (room.id === 'default-room') return '系统预设';
		return new Date(room.createdAt!).toLocaleDateString('zh-CN', {
			month: '2-digit',
			day: '2-digit',
		});
	};

	return (
		<div className="relative min-h-screen selection:bg-blue-100">
			<BackgroundDecor />

			{/* 顶部导航栏 */}
			<header className="sticky top-0 z-50 border-b bg-white px-4 py-3 sm:px-6 lg:px-8 dark:bg-gray-800">
				<div className="mx-auto flex max-w-7xl items-center justify-between">
					<div className="flex items-center gap-4">
						<Button
							variant="ghost"
							size="sm"
							onClick={() => navigate('/room')}
							className="text-gray-600 dark:text-gray-400"
						>
							<ArrowLeft className="mr-1 h-4 w-4" />
							返回大厅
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
									d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
								/>
							</svg>
							<h1 className="text-lg font-bold text-gray-900 dark:text-gray-100">
								无限画布
							</h1>
						</div>
					</div>
					<div className="flex items-center gap-3">
						<Button
							variant="ghost"
							size="sm"
							onClick={fetchRooms}
							disabled={loading}
							className="text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
						>
							<RefreshCw
								className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`}
							/>
							刷新
						</Button>
						<Button
							variant="default"
							size="sm"
							onClick={() => navigate('/room/whiteboard/create')}
							className="bg-black text-white hover:bg-gray-800 dark:bg-white dark:text-black dark:hover:bg-gray-200"
						>
							<Plus className="mr-1 h-4 w-4" />
							创建房间
						</Button>
					</div>
				</div>
			</header>

			<main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
				<div className="mx-auto max-w-6xl">
					{/* 用户统计 */}

					<BoardStats user={user} rooms={rooms} userStats={userStats} />

					{/* 房间列表 */}
					<div className="relative">
						<div className="mb-6 flex items-center justify-between">
							<h3 className="flex items-center gap-2 text-xl font-black tracking-tight text-zinc-900 dark:text-zinc-100">
								房间中心
								{!loading && (
									<span className="rounded-full bg-zinc-200/50 px-2.5 py-0.5 text-xs font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
										{rooms.length}
									</span>
								)}
							</h3>

							<div className="flex w-full max-w-xs items-center gap-2 rounded-xl border border-zinc-200 bg-white p-1 px-1.5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
								<div className="relative flex-1">
									<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
									<Input
										placeholder="输入房间 ID 加入..."
										value={searchId}
										onChange={(e) => setSearchId(e.target.value)}
										onKeyDown={(e) => e.key === 'Enter' && handleDirectJoin()}
										className="border-none bg-transparent pl-9 shadow-none focus-visible:ring-0"
									/>
								</div>
								<Button
									variant="secondary"
									size="sm"
									disabled={!searchId.trim() || isSearching}
									onClick={handleDirectJoin}
									className="h-8 rounded-lg"
								>
									{isSearching ? (
										<Loader2 className="h-4 w-4 animate-spin" />
									) : (
										'加入'
									)}
								</Button>
							</div>
						</div>

						{loading ? (
							<div className="flex h-64 items-center justify-center rounded-2xl">
								<RefreshCw className="h-8 w-8 animate-spin text-zinc-400" />
							</div>
						) : rooms.length === 0 ? (
							<div className="flex flex-col items-center justify-center rounded-2xl border border-white/20 bg-white/40 py-20 backdrop-blur-md dark:bg-zinc-900/40">
								<Plus className="mb-4 h-12 w-12 text-zinc-300" />
								<p className="text-zinc-500">暂无房间，快去创建一个吧</p>
							</div>
						) : (
							<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
								{rooms.map((room) => (
									<div
										key={room.id}
										onClick={() => handleEnterRoom(room.id)}
										className="group border-gray relative flex flex-col overflow-hidden rounded-2xl border bg-white/60 p-5 transition-all duration-300 hover:-translate-y-1.5 hover:border-zinc-300 hover:shadow-2xl dark:border-zinc-800/50 dark:bg-zinc-900/60"
									>
										{/* 私密房间的背景图标 */}
										{room.isPrivate && (
											<Lock className="absolute -top-2 -right-2 h-18 w-18 text-zinc-500/5 transition-transform duration-500 group-hover:scale-110 group-hover:rotate-12" />
										)}

										<div className="mb-6">
											<div className="mb-2 flex items-center justify-between">
												<h3 className="truncate text-lg font-black text-zinc-900 dark:text-zinc-100">
													{room.name}
												</h3>
												{room.isPrivate && (
													<Lock className="h-4 w-4 text-amber-500" />
												)}
											</div>

											<div className="flex flex-wrap gap-2">
												{room.id === 'default-room' ? (
													<span className="flex items-center gap-1 rounded-md bg-blue-500/10 px-2 py-0.5 text-[10px] font-bold text-blue-600">
														<ShieldCheck className="h-3 w-3" /> 官方
													</span>
												) : (
													<span className="flex items-center gap-1 rounded-md bg-zinc-500/10 px-2 py-0.5 text-[10px] font-bold text-zinc-500">
														<Calendar className="h-3 w-3" />{' '}
														{renderRoomCreatedAt(room)}
													</span>
												)}
											</div>
										</div>

										<div className="mt-auto flex items-center justify-between border-t border-zinc-100 pt-4 dark:border-zinc-800">
											<div className="flex items-center gap-2">
												<div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
													<User className="h-3.5 w-3.5 text-zinc-500" />
												</div>
												<span className="max-w-[100px] truncate text-xs font-bold text-zinc-500">
													{room.id === 'default-room'
														? 'SYSTEM'
														: room.creatorName || '未知用户'}
												</span>
											</div>

											{room.id !== 'default-room' &&
												room.ownerId === user?.id?.toString() && (
													<button
														onClick={(e) => handleDeleteRoom(e, room.id)}
														className="rounded-full p-2 text-zinc-400 transition-all hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
													>
														<Trash2 className="h-4 w-4" />
													</button>
												)}
										</div>
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			</main>

			{/* 提示对话框 */}
			<AlertDialog open={isAlertOpen} onOpenChange={setIsAlertOpen}>
				<AlertDialogPopup>
					<AlertDialogHeader>
						<AlertDialogTitle>提示</AlertDialogTitle>
						<AlertDialogDescription>{alertMessage}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogClose>
							<Button>确定</Button>
						</AlertDialogClose>
					</AlertDialogFooter>
				</AlertDialogPopup>
			</AlertDialog>

			{/* 确认删除对话框 */}
			<AlertDialog
				open={isConfirmDeleteOpen}
				onOpenChange={setIsConfirmDeleteOpen}
			>
				<AlertDialogPopup>
					<AlertDialogHeader>
						<AlertDialogTitle>确认删除</AlertDialogTitle>
						<AlertDialogDescription>
							确认删除房间 "{roomNameToDelete}" ？
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogClose>
							<Button variant="outline">取消</Button>
						</AlertDialogClose>
						<Button
							onClick={confirmDeleteRoom}
							variant="destructive"
							className="ml-2"
						>
							确定
						</Button>
					</AlertDialogFooter>
				</AlertDialogPopup>
			</AlertDialog>

			{/* 加入房间对话框 */}
			<AlertDialog open={isJoinDialogOpen} onOpenChange={setIsJoinDialogOpen}>
				<AlertDialogPopup>
					<AlertDialogHeader>
						<AlertDialogTitle>加入私密房间</AlertDialogTitle>
						<AlertDialogDescription>
							#{joinRoomId}
							<br />
							该房间需要密码才能加入。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<div className="px-6 py-4">
						<Input
							type="password"
							placeholder="输入密码..."
							value={joinPassword}
							onChange={(e) => setJoinPassword(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === 'Enter') {
									handleJoinRoom();
								}
							}}
							className="w-full"
						/>
					</div>
					<AlertDialogFooter>
						<AlertDialogClose>
							<Button variant="outline">取消</Button>
						</AlertDialogClose>
						<Button onClick={handleJoinRoom} className="ml-2">
							加入房间
						</Button>
					</AlertDialogFooter>
				</AlertDialogPopup>
			</AlertDialog>
		</div>
	);
}
