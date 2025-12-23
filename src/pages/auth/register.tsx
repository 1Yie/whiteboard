import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../api/auth';
import { toast } from 'sonner';
import { Turnstile } from '@marsidev/react-turnstile';

export function Register() {
	const [username, setUsername] = useState('');
	const [password, setPassword] = useState('');
	const [confirmPassword, setConfirmPassword] = useState('');
	const [isLoading, setIsLoading] = useState(false);
	const [captchaToken, setCaptchaToken] = useState<string | null>(null);

	const navigate = useNavigate();

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!username.trim() || !password.trim()) {
			toast.error('请输入用户名和密码');
			return;
		}

		if (password !== confirmPassword) {
			toast.error('两次输入的密码不一致');
			return;
		}

		if (password.length < 6) {
			toast.error('密码长度至少6位');
			return;
		}

		if (!captchaToken) {
			toast.error('请先完成人机验证');
			return;
		}

		setIsLoading(true);

		try {
			const response = await authApi.register({
				username: username.trim(),
				password,
				captchaToken,
			});

			if (
				response.data &&
				'success' in response.data &&
				response.data.success
			) {
				toast.success('注册成功，请登录');
				navigate('/login');
			} else if (response.error?.value) {
				const error = response.error.value as { message?: string };
				toast.error(error.message || '注册失败');
			} else {
				toast.error('注册失败');
			}
		} catch (error) {
			console.error('注册错误:', error);
			toast.error('注册失败，请稍后重试');
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<div className="flex min-h-screen w-full bg-white selection:bg-zinc-900 selection:text-white">
			{/* 左侧：注册表单 */}
			<div className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
				<div className="w-full max-w-md space-y-8">
					<div>
						<h2 className="mt-6 text-center text-3xl font-extrabold text-zinc-900">
							加入 Infinite Brain
						</h2>
						<p className="mt-2 text-center text-sm text-zinc-600">
							已有账号？
							<a
								href="/login"
								className="ml-1 font-medium text-zinc-900 hover:text-zinc-700"
							>
								立即登录
							</a>
						</p>
					</div>

					<div className="mt-8 space-y-6">
						<div className="space-y-4">
							<div>
								<label
									htmlFor="username"
									className="block text-sm font-medium text-zinc-700"
								>
									用户名
								</label>
								<input
									id="username"
									name="username"
									type="text"
									required
									className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 placeholder-zinc-500 shadow-sm focus:border-zinc-900 focus:ring-zinc-900 focus:outline-none sm:text-sm"
									placeholder="请输入用户名"
									value={username}
									onChange={(e) => setUsername(e.target.value)}
									disabled={isLoading}
								/>
							</div>
							<div>
								<label
									htmlFor="password"
									className="block text-sm font-medium text-zinc-700"
								>
									密码
								</label>
								<input
									id="password"
									name="password"
									type="password"
									required
									className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 placeholder-zinc-500 shadow-sm focus:border-zinc-900 focus:ring-zinc-900 focus:outline-none sm:text-sm"
									placeholder="请输入密码（至少6位）"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									disabled={isLoading}
								/>
							</div>
							<div>
								<label
									htmlFor="confirmPassword"
									className="block text-sm font-medium text-zinc-700"
								>
									确认密码
								</label>
								<input
									id="confirmPassword"
									name="confirmPassword"
									type="password"
									required
									className="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-zinc-900 placeholder-zinc-500 shadow-sm focus:border-zinc-900 focus:ring-zinc-900 focus:outline-none sm:text-sm"
									placeholder="请再次输入密码"
									value={confirmPassword}
									onChange={(e) => setConfirmPassword(e.target.value)}
									disabled={isLoading}
								/>
							</div>
						</div>

						{/* Cloudflare Turnstile 验证码 */}
						<div className="overflow-hidden rounded-lg border border-zinc-300">
							<Turnstile
								className="cf-turnstile"
								siteKey={import.meta.env.VITE_SITE_KEY as string}
								onSuccess={setCaptchaToken}
								options={{ size: 'flexible' }}
								onError={() => setCaptchaToken(null)}
								onExpire={() => setCaptchaToken(null)}
							/>
						</div>

						<div>
							<button
								type="button"
								onClick={handleSubmit}
								disabled={isLoading}
								className="flex w-full justify-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus:ring-2 focus:ring-zinc-900 focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
							>
								{isLoading ? '注册中...' : '注册'}
							</button>
						</div>
					</div>
				</div>
			</div>

			{/* 右侧：装饰展示区 */}
			<div className="relative hidden overflow-hidden bg-zinc-50 lg:flex lg:w-1/2 lg:flex-col lg:items-center lg:justify-center">
				{/* 背景装饰图案 */}
				<div className="absolute inset-0 z-0 opacity-40">
					<div className="animate-blob absolute -right-4 bottom-0 h-72 w-72 rounded-full bg-blue-300 opacity-20 mix-blend-multiply blur-3xl filter"></div>
					<div className="animate-blob animation-delay-2000 absolute bottom-0 -left-4 h-72 w-72 rounded-full bg-indigo-300 opacity-20 mix-blend-multiply blur-3xl filter"></div>
					<div className="animate-blob animation-delay-4000 absolute -top-8 right-20 h-72 w-72 rounded-full bg-sky-300 opacity-20 mix-blend-multiply blur-3xl filter"></div>
				</div>

				<div className="relative z-10 w-full max-w-lg px-8">
					{/* 模拟堆叠效果的卡片 */}
					<div className="relative">
						<div className="absolute inset-0 translate-x-2 translate-y-2 -rotate-2 rounded-2xl border border-zinc-200 bg-zinc-100 shadow-sm"></div>

						{/* 主卡片 */}
						<div className="relative rotate-1 rounded-2xl border border-zinc-200/60 bg-white/80 p-10 shadow-xl backdrop-blur-sm transition-transform duration-500 hover:rotate-1">
							{/* 点状网格背景 */}
							<div
								className="pointer-events-none absolute inset-0 rounded-2xl opacity-[0.08]"
								style={{
									backgroundImage:
										'radial-gradient(#18181b 1px, transparent 1px)',
									backgroundSize: '20px 20px',
								}}
							></div>

							{/* 笔记内容 */}
							<div className="relative space-y-10">
								{/* 装饰性标题 */}
								<div>
									<div className="mb-2 h-2 w-24 rounded-full bg-zinc-100"></div>
									<h3 className="text-xl font-bold tracking-tight text-zinc-800">
										Join the Community
									</h3>
								</div>

								{/* 特性列表 */}
								<div className="space-y-8">
									<div className="group flex items-start gap-4">
										<div className="mt-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 transition-colors group-hover:border-zinc-900 group-hover:bg-zinc-900">
											<div className="h-1.5 w-1.5 rounded-full bg-zinc-400 transition-colors group-hover:bg-white"></div>
										</div>
										<div className="flex-1">
											<div className="text-base font-semibold text-zinc-900">
												零门槛开始
											</div>
											<p className="mt-1 text-sm leading-relaxed text-zinc-500">
												无需复杂配置，简单注册即可开启创作之旅。
											</p>
										</div>
									</div>

									<div className="group flex items-start gap-4">
										<div className="mt-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 transition-colors group-hover:border-zinc-900 group-hover:bg-zinc-900">
											<div className="h-1.5 w-1.5 rounded-full bg-zinc-400 transition-colors group-hover:bg-white"></div>
										</div>
										<div className="flex-1">
											<div className="text-base font-semibold text-zinc-900">
												加入社区
											</div>
											<p className="mt-1 text-sm leading-relaxed text-zinc-500">
												与其他创作者一起分享交流，获取无限灵感。
											</p>
										</div>
									</div>

									<div className="group flex items-start gap-4">
										<div className="mt-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 transition-colors group-hover:border-zinc-900 group-hover:bg-zinc-900">
											<div className="h-1.5 w-1.5 rounded-full bg-zinc-400 transition-colors group-hover:bg-white"></div>
										</div>
										<div className="flex-1">
											<div className="text-base font-semibold text-zinc-900">
												随时随地
											</div>
											<p className="mt-1 text-sm leading-relaxed text-zinc-500">
												云端实时同步，在任何设备上访问你的创作。
											</p>
										</div>
									</div>
								</div>

								{/* 装饰性涂鸦 */}
								<div className="pt-2">
									<svg
										width="100%"
										height="40"
										className="opacity-40"
										viewBox="0 0 340 40"
									>
										<path
											d="M10 20 Q90 25 170 20 T330 20"
											stroke="#18181b"
											strokeWidth="2"
											fill="none"
											strokeLinecap="round"
											strokeDasharray="4,6"
										/>
									</svg>
								</div>
							</div>
						</div>
					</div>

					<p className="mt-10 text-center text-sm font-medium tracking-wide text-zinc-400">
						INFINITE BRAIN &copy; {new Date().getFullYear()}
					</p>
				</div>
			</div>
		</div>
	);
}
