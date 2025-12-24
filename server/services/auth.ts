import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { TIME_OUT } from '../utils/verify';

type TurnstileVerifyResult = {
	success: boolean;
	'error-codes'?: string[];
};

export const authService = {
	/**
	 * Verify Turnstile CAPTCHA token
	 */
	async verifyCaptcha(
		captchaToken: string
	): Promise<{ success: boolean; message?: string }> {
		const secretKey = process.env.TURNSTILE_SECRET_KEY;
		const isDevelopment = process.env.NODE_ENV !== 'production';

		console.log(
			'环境变量 TURNSTILE_SECRET_KEY:',
			secretKey ? '已设置' : '未设置'
		);
		console.log('开发环境模式:', isDevelopment);

		if (!secretKey) {
			console.error('TURNSTILE_SECRET_KEY 环境变量未设置');
			return { success: false, message: '服务器配置错误' };
		}

		console.log(
			'开始验证 Captcha Token:',
			captchaToken.substring(0, 20) + '...'
		);

		const verifyRes = await fetch(
			'https://challenges.cloudflare.com/turnstile/v0/siteverify',
			{
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				method: 'POST',
				body: new URLSearchParams({
					secret: secretKey,
					response: captchaToken,
				}),
			}
		);

		const captchaResult = (await verifyRes.json()) as TurnstileVerifyResult;
		console.log('Captcha 验证结果:', captchaResult);

		if (!captchaResult.success) {
			console.warn('Turnstile 验证失败:', captchaResult);
			return { success: false, message: '人机验证失败' };
		}

		return { success: true };
	},

	/**
	 * Register a new user
	 */
	async register(username: string, password: string, captchaToken: string) {
		// Verify CAPTCHA
		const captchaCheck = await this.verifyCaptcha(captchaToken);
		if (!captchaCheck.success) {
			return {
				success: false,
				message: captchaCheck.message || '验证失败',
				status: captchaCheck.message === '服务器配置错误' ? 500 : 400,
			};
		}

		const hashedPassword = await Bun.password.hash(password);
		try {
			await db.insert(users).values({
				username,
				password: hashedPassword,
			});
			return { success: true, message: '注册成功', status: 200 };
		} catch (e) {
			console.warn(e);
			return { success: false, message: '用户名已存在', status: 400 };
		}
	},

	/**
	 * Login user
	 */
	async login(
		username: string,
		password: string,
		captchaToken: string,
		jwtSign: (payload: {
			id: number;
			name: string;
			exp: number;
		}) => Promise<string>
	) {
		// Verify CAPTCHA
		const captchaCheck = await this.verifyCaptcha(captchaToken);
		if (!captchaCheck.success) {
			return {
				success: false,
				message: captchaCheck.message || '验证失败',
				status: captchaCheck.message === '服务器配置错误' ? 500 : 400,
			};
		}

		// Verify username and password
		const [user] = await db
			.select()
			.from(users)
			.where(eq(users.username, username));

		if (!user) {
			return { success: false, message: '用户不存在', status: 401 };
		}

		const isMatch = await Bun.password.verify(password, user.password);
		if (!isMatch) {
			return { success: false, message: '密码错误', status: 401 };
		}

		const token = await jwtSign({
			id: user.id,
			name: user.username,
			exp: Math.floor(Date.now() / 1000) + TIME_OUT,
		});

		// Update last login token to prevent multiple logins
		await db
			.update(users)
			.set({ lastLoginToken: token })
			.where(eq(users.id, user.id));

		return {
			success: true,
			user: { id: user.id, name: user.username },
			token,
			status: 200,
		};
	},

	/**
	 * Update user profile
	 */
	async updateProfile(
		userId: number,
		currentUsername: string,
		newUsername?: string,
		newPassword?: string,
		jwtSign?: (payload: {
			id: number;
			name: string;
			exp: number;
		}) => Promise<string>
	) {
		// Check if username is already taken by another user
		if (newUsername && newUsername !== currentUsername) {
			const [existingUser] = await db
				.select()
				.from(users)
				.where(eq(users.username, newUsername));

			if (existingUser) {
				return { success: false, message: '用户名已被使用', status: 409 };
			}
		}

		// Prepare update data
		const updateData: Partial<typeof users.$inferInsert> = {};
		let newToken: string | undefined;

		if (newUsername && newUsername !== currentUsername && jwtSign) {
			updateData.username = newUsername;

			// Generate new Token
			newToken = await jwtSign({
				id: userId,
				name: newUsername,
				exp: Math.floor(Date.now() / 1000) + TIME_OUT,
			});
			updateData.lastLoginToken = newToken;
		}

		if (newPassword) {
			updateData.password = await Bun.password.hash(newPassword);
		}

		// Update user information
		if (Object.keys(updateData).length > 0) {
			await db.update(users).set(updateData).where(eq(users.id, userId));
		}

		return {
			success: true,
			message: '资料更新成功',
			user: {
				id: userId,
				name: newUsername || currentUsername,
			},
			newToken,
			status: 200,
		};
	},
};
