import { treaty } from '@elysiajs/eden';
import type { App } from '../../server';

let isExiting = false;

export const client = treaty<App>(import.meta.env.VITE_API_URL || '', {
	fetch: {
		credentials: 'include',
	},
	async onResponse(response) {
		if (isExiting) return;

		if ([401, 422, 500, 501].includes(response.status)) {
			try {
				const clonedRes = response.clone();
				const bodyText = await clonedRes.text();

				if (bodyText.includes('会话已失效，请重新登录')) {
					isExiting = true;
					window.dispatchEvent(new CustomEvent('auth:session-expired'));
				} else if (bodyText.includes('Token 已过期')) {
					isExiting = true;
					window.dispatchEvent(new CustomEvent('auth:token-expired'));
				}
			} catch (err) {
				console.error('拦截器读取 Body 失败', err);
			}
		}
	},
});

/**
 * 最终清理逻辑
 */
export async function finalizeLogout() {
	isExiting = true;

	try {
		await client.api.auth.logout.post();
	} catch (e) {
		console.warn('服务端注销跳过或失败', e);
	}

	localStorage.clear();
	sessionStorage.clear();

	window.location.replace('/login');
}
