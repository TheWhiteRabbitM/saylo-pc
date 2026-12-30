import * as v from 'valibot';

import { createState, persistLocalStorage } from '@/shared/rxstate';

import { DEFAULT_NOTIFICATION_PREFERENCES, NOTIFICATION_PREFERENCES_STORAGE_KEY } from './constants';
import { notificationPreferencesSchema } from './schemas';
import { type NotificationPreferences } from './types';

const preferences$ = createState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);

persistLocalStorage(preferences$, {
  key: NOTIFICATION_PREFERENCES_STORAGE_KEY,
  decode: raw => v.parse(notificationPreferencesSchema, JSON.parse(raw)),
});

export const notificationPreferencesRepository = { preferences$ };
