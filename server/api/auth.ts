import { Elysia, t } from 'elysia';
import { jwtAccess, auth, TIME_OUT } from '../utils/verify';
import { authService } from '../services/auth';

const SuccessResponse = t.Object({
	success: t.Boolean(),
	message: t.String(),
});

const ErrorResponse = t.Object({
	success: t.Boolean({ default: false }),
	message: t.String(),
});

const UserSchema = t.Object({
	id: t.Number(),
	name: t.String(),
});

export const authRoutes = new Elysia({ prefix: '/auth' })
	.use(jwtAccess)

	.post(
		'/register',
		async ({ body, set }) => {
			const result = await authService.register(
				body.username,
				body.password,
				body.captchaToken
			);
			set.status = result.status;
			return { success: result.success, message: result.message };
		},
		{
			body: t.Object({
				username: t.String({ minLength: 3, description: '用户名' }),
				password: t.String({ minLength: 6, description: '密码' }),
				captchaToken: t.String({ description: '人机验证令牌' }),
			}),
			response: {
				200: SuccessResponse,
				400: ErrorResponse,
			},
			detail: {
				tags: ['Auth'],
				summary: '用户注册',
				description: '创建一个新的用户账户，用户名不可重复。',
			},
		}
	)

	.post(
		'/login',
		async ({ body, jwt, set, cookie }) => {
			const result = await authService.login(
				body.username,
				body.password,
				body.captchaToken,
				jwt.sign
			);

			set.status = result.status;

			if (result.success && result.token && result.user) {
				// Set cookie in production with httpOnly: true
				if (cookie.auth) {
					cookie.auth.set({
						value: result.token,
						httpOnly: true,
						maxAge: TIME_OUT,
						path: '/',
					});
				}
				return { success: true as const, user: result.user };
			}

			return { success: false as const, message: result.message || '登录失败' };
		},
		{
			body: t.Object({
				username: t.String({ default: 'admin' }),
				password: t.String({ default: '123456' }),
				captchaToken: t.String({ description: '人机验证令牌' }),
			}),
			response: {
				200: t.Object({
					success: t.Boolean(),
					user: UserSchema,
				}),
				401: ErrorResponse,
			},
			detail: {
				tags: ['Auth'],
				summary: '用户登录',
				description: '验证用户名密码，成功后设置 Cookie 并返回用户信息。',
			},
		}
	)

	.post(
		'/logout',
		async ({ cookie }) => {
			if (cookie.auth) {
				cookie.auth.set({
					value: '',
					httpOnly: false,
					maxAge: 0,
					path: '/',
				});
			}
			return { success: true, message: '登出成功' };
		},
		{
			response: {
				200: SuccessResponse,
			},
			detail: {
				tags: ['Auth'],
				summary: '退出登录',
				description: '清除用户 Cookie。',
			},
		}
	)

	.use(auth)
	.get(
		'/me',
		({ user }) => {
			return {
				success: true,
				user: {
					id: user.id,
					name: user.name,
					exp: user.exp,
				},
			};
		},
		{
			response: {
				200: t.Object({
					success: t.Boolean(),
					user: t.Object({
						id: t.Number(),
						name: t.String(),
						exp: t.Number(),
					}),
				}),
			},
			detail: {
				tags: ['Auth'],
				summary: '获取当前用户',
				description: '通过 Cookie 中的 Token 验证用户身份。',
			},
		}
	)

	.put(
		'/profile',
		async ({ body, user, set, jwt, cookie }) => {
			const result = await authService.updateProfile(
				user.id,
				user.name,
				body.username,
				body.password,
				jwt.sign
			);

			set.status = result.status;

			// If new token generated, update cookie
			if (result.newToken && cookie.auth) {
				cookie.auth.set({
					value: result.newToken,
					httpOnly: true,
					maxAge: TIME_OUT,
					path: '/',
				});
			}

			return {
				success: result.success,
				message: result.message,
				user: result.user,
			};
		},
		{
			body: t.Object({
				username: t.Optional(t.String()),
				password: t.Optional(t.String()),
			}),
			response: {
				200: t.Object({
					success: t.Boolean(),
					message: t.String(),
					user: UserSchema,
				}),
				409: ErrorResponse,
			},
			detail: {
				tags: ['Auth'],
				summary: '更新用户资料',
				description: '更新当前用户的用户名或密码。',
			},
		}
	);
