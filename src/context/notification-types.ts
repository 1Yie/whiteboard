export type NotificationType = 'info' | 'success' | 'warning' | 'error';
export type NotificationCategory =
	| 'system'
	| 'board'
	| 'guess_draw'
	| 'color_clash';

export interface Notification {
	id: number;
	userId: string;
	title: string;
	content: string;
	type: NotificationType;
	category: NotificationCategory;
	link?: string;
	metadata?: string; // JSON string
	isRead: boolean;
	createdAt: string | Date;
}
