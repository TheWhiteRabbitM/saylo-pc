import * as v from 'valibot';

import { DEFAULT_NOTIFICATION_PREFERENCES } from './constants';

export const notificationPreferencesSchema = v.fallback(
  v.object({ enabled: v.boolean(), showsText: v.boolean() }),
  DEFAULT_NOTIFICATION_PREFERENCES,
);
