import { useState, useEffect } from 'react';
import {
	AlertDialog,
	AlertDialogContent,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogDescription,
	AlertDialogFooter,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { finalizeLogout } from '@/api/client';

export function SessionDialog() {
	const [isOpen, setIsOpen] = useState(false);
	const [dialogContent, setDialogContent] = useState({
		title: '会话已失效',
		desc: '您的登录会话已过期，请重新登录。',
		buttonText: '重新登录',
	});

	useEffect(() => {
		const handleExpired = () => {
			setDialogContent({
				title: '会话已失效',
				desc: '您的登录会话已在其他地方登录，您已被迫退出。',
				buttonText: '重新登录',
			});
			setIsOpen(true);
		};

		const handleTokenExpired = () => {
			setDialogContent({
				title: '安全令牌过期',
				desc: '为了您的账户安全，请重新登录以刷新访问令牌。',
				buttonText: '重新登录',
			});
			setIsOpen(true);
		};

		window.addEventListener('auth:session-expired', handleExpired);
		window.addEventListener('auth:token-expired', handleTokenExpired);

		return () => {
			window.removeEventListener('auth:session-expired', handleExpired);
			window.removeEventListener('auth:token-expired', handleTokenExpired);
		};
	}, []);

	return (
		<AlertDialog open={isOpen} onOpenChange={setIsOpen}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{dialogContent.title}</AlertDialogTitle>
					<AlertDialogDescription>{dialogContent.desc}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<Button onClick={finalizeLogout} className="w-full sm:w-auto">
						{dialogContent.buttonText}
					</Button>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
