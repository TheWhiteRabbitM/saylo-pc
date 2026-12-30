import { useAction, useRead } from '@/shared/hooks';

import { DEFAULT_NOTIFICATION_PREFERENCES } from './constants';
import { notificationPreferencesResource, setNotificationPreferences } from './resource';

const NO_PARAMS = {};

export const useNotificationPreferences = () => {
  return useRead(notificationPreferencesResource, { params: NO_PARAMS, defaultValue: DEFAULT_NOTIFICATION_PREFERENCES });
};

export const useSetNotificationPreferences = () => useAction(setNotificationPreferences);
