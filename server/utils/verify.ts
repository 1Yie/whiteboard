import { Elysia } from 'elysia';
import { jwt } from '@elysiajs/jwt';
import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';

export const TIME_OUT = 7 * 24 * 60 * 60; // 7天
export const JWT_SECRET =
	process.env.JWT_SECRET_KEY || 'jTsW4gYMVLwITB320UYYOhV3Eo6LQHmFewnOdDIblMH';

export interface JwtPayload {
	id: number;
	name: string;
	exp: number;
}

export const jwtAccess = (app: Elysia) =>
	app.use(
		jwt({
			name: 'jwt',
			secret: JWT_SECRET,
		})
	);

export const auth = (app: Elysia) =>
	app.use(jwtAccess).derive(async ({ jwt, cookie, set }) => {
		const token = cookie.auth?.value;

		if (!token) throw new Error('未登录');

		const rawPayload = await jwt.verify(token as string);
		if (!rawPayload) throw new Error('Token 无效');

		const payload = rawPayload as unknown as JwtPayload;

		if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
			set.status = 401;
			throw new Error('Token 已过期');
		}

		// 检查last_login_token是否匹配，防止多重登录
		const [user] = await db
			.select({ lastLoginToken: users.lastLoginToken })
			.from(users)
			.where(eq(users.id, payload.id));

		if (!user || user.lastLoginToken !== token) {
			set.status = 422;
			throw new Error('会话已失效，请重新登录');
		}

		return {
			user: {
				...payload,
				id: payload.id,
			},
		};
	});

export const optionalAuth = (app: Elysia) =>
	app.use(jwtAccess).derive(async ({ jwt, cookie }) => {
		const token = cookie.auth?.value;

		// 这里的 guestUser 也要包含 token 字段，设为 undefined 或 null
		const guestUser = () => ({
			user: { id: `guest-${crypto.randomUUID()}`, name: 'Guest' },
			token: undefined, // 补上这一行
		});

		if (!token) return guestUser();

		const rawPayload = await jwt.verify(token as string);
		if (!rawPayload) return guestUser();

		const payload = rawPayload as unknown as JwtPayload;

		// 检查过期
		if (payload.exp && payload.exp < Math.floor(Date.now() / 1000))
			return guestUser();

		// 检查数据库
		const [user] = await db
			.select({ lastLoginToken: users.lastLoginToken })
			.from(users)
			.where(eq(users.id, payload.id));

		if (!user || user.lastLoginToken !== token) return guestUser();

		return {
			user: { ...payload, id: payload.id },
			token, // 只有这里返回了真正的 token
		};
	});
