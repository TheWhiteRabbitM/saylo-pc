import { type NotificationPreferences } from './types';

export const NOTIFICATION_PREFERENCES_STORAGE_KEY = 'pb:chat-notification-preferences';
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = { enabled: true, showsText: true };
