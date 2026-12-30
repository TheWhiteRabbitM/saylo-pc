import { type BrowserWindow, Notification, ipcMain } from 'electron';

import { createActiveRegistry } from './activeRegistry';

type NotificationPayload = { id: string; title: string; body: string };

/** Shows the messages' notifications. A click brings the window forward and names the chat to open. */
export function setupNotifications(getMainWindow: () => BrowserWindow | null): void {
  const activeRegistry = createActiveRegistry();

  ipcMain.handle('showNotification', (_event, payload: NotificationPayload) => {
    const notification = new Notification({ title: payload.title, body: payload.body });
    notification.on('click', () => {
      const window = getMainWindow();
      if (!window) return;
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
      window.webContents.send('notification-clicked', payload.id);
    });
    activeRegistry.register(payload.id, notification);
    notification.show();
  });

  ipcMain.handle('clearNotificationsForSession', (_event, sessionId: string) => {
    activeRegistry.closeForSession(sessionId);
  });
}
