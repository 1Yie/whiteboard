import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { SessionDialog } from '@/components/session-dialog.tsx';
import { NotificationProvider } from '@/context/notification-context';

createRoot(document.getElementById('root')!).render(
	<StrictMode>
		<NotificationProvider>
			<App />
			<SessionDialog />
		</NotificationProvider>
	</StrictMode>
);
