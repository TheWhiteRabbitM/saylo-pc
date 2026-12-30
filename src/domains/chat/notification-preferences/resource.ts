import { type Observable, map, of, take } from 'rxjs';

import { createStreamResource } from '@/shared/resource';

import { DEFAULT_NOTIFICATION_PREFERENCES } from './constants';
import { notificationPreferencesRepository } from './repository';
import { type NotificationPreferences } from './types';

export const notificationPreferencesResource = createStreamResource<object>({
  key: () => 'all',
})
  .subscribe<NotificationPreferences>(() => notificationPreferencesRepository.preferences$.value$)
  .mock(() => of({ enabled: true, showsText: true }))
  .cache<NotificationPreferences>({
    initial: DEFAULT_NOTIFICATION_PREFERENCES,
    map: (_, value) => value,
  })
  .build();

export function setNotificationPreferences(preferences: NotificationPreferences): Observable<null> {
  return notificationPreferencesRepository.preferences$.set(preferences).pipe(
    map(() => null),
    take(1),
  );
}
