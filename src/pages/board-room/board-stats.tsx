import type { BoardRoom } from '../../api/board';
import type { User } from '../../api/auth';
import { House, Pen, PenLine, FilePenLine, SquarePen } from 'lucide-react';

interface BoardStatsProps {
	user: User | null;
	rooms: BoardRoom[];
	userStats: {
		totalStrokes: number;
		todayStrokes: number;
		totalPixels: number;
		todayPixels: number;
	};
}

export function BoardStats({ user, rooms, userStats }: BoardStatsProps) {
	return (
		<div className="mb-8 rounded-xl border border-zinc-200 bg-white/60 p-6 dark:border-zinc-700 dark:bg-zinc-800">
			<div className="grid grid-cols-3 gap-8 md:grid-cols-5">
				<div className="text-center">
					<House className="mb-0.5 inline h-6 w-6 text-red-400" />
					<div className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
						{
							rooms.filter((room) => room.ownerId === user?.id?.toString())
								.length
						}
					</div>
					<div className="text-sm text-gray-600 dark:text-gray-400">
						我的房间
					</div>
				</div>
				<div className="text-center">
					<Pen className="mb-0.5 inline h-6 w-6 text-blue-400" />
					<div className="text-2xl font-bold text-zinc-800 dark:text-zinc-200">
						{userStats.todayStrokes}
					</div>
					<div className="text-sm text-gray-600 dark:text-gray-400">
						今日笔画
					</div>
				</div>
				<div className="text-center">
					<PenLine className="mb-0.5 inline h-6 w-6 text-orange-400" />
					<div className="text-2xl font-bold text-zinc-700 dark:text-zinc-300">
						{userStats.totalStrokes.toLocaleString()}
					</div>
					<div className="text-sm text-gray-600 dark:text-gray-400">
						总共笔画
					</div>
				</div>
				<div className="text-center">
					<SquarePen className="mb-0.5 inline h-6 w-6 text-green-400" />
					<div className="text-2xl font-bold text-zinc-600 dark:text-zinc-400">
						{userStats.todayPixels.toLocaleString()}
					</div>
					<div className="text-sm text-gray-600 dark:text-gray-400">
						今日像素
					</div>
				</div>
				<div className="text-center">
					<FilePenLine className="mb-0.5 inline h-6 w-6 text-cyan-400" />
					<div className="text-2xl font-bold text-zinc-600 dark:text-zinc-400">
						{userStats.totalPixels.toLocaleString()}
					</div>
					<div className="text-sm text-gray-600 dark:text-gray-400">
						总共像素
					</div>
				</div>
			</div>
		</div>
	);
}
