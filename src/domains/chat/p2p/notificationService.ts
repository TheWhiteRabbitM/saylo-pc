/**
 * Inbound **local OS** notifications: subscribes to the room/message resources
 * and fires desktop notifications + badge counts for our own unread messages.
 *
 * A container-root orchestration primitive (effect orchestration over domain resources); its lifecycle is driven from the aggregate's headless
 * binding via `notifications/hooks.ts`.
 */

import { combineLatest, map, of, switchMap, withLatestFrom } from 'rxjs';

import { isElectron } from '@/shared/env';
import { notificationPreferencesResource } from '../notification-preferences/resource';
import { chatMessageService } from '../session/service';

import { p2pMessagesResource, p2pRoomsResource } from './resource';

type NotificationLabels = {
  /** Replaces the sender's name and the text when the user hides them. */
  hiddenTitle: string;
  newMessage: string;
};

type NotificationServiceParams = {
  userId: string;
  getActiveChatId: () => string | null;
  navigateToChat: (sessionId: string) => void;
  /** Read on every notification, so a language change needs no restart. */
  getLabels: () => NotificationLabels;
};

type NotificationServiceHandle = {
  dispose: VoidFunction;
};

// The first sync after pairing, and a start after days offline, both bring in old unread messages at once: those only
// move the badge.
const FRESH_MESSAGE_WINDOW_MS = 2 * 60_000;

// Tracks already-notified unread message IDs per user, kept at module scope so
// service re-creation (caused e.g. by `useNotificationService`'s effect
// re-running on `getActiveChatId`/`navigateToChat` identity changes — every
// route navigation rebuilds those) doesn't reset state and re-fire OS
// notifications for messages that are still in the "unread" set.
const previousUnreadIdsByUser = new Map<string, Map<string, Set<string>>>();

export const createNotificationService = (params: NotificationServiceParams): NotificationServiceHandle => {
  if (!isElectron()) {
    return { dispose: () => {} };
  }

  const { userId, getActiveChatId, navigateToChat, getLabels } = params;
  const freshSince = Date.now() - FRESH_MESSAGE_WINDOW_MS;

  let previousUnreadIds = previousUnreadIdsByUser.get(userId) ?? new Map<string, Set<string>>();
  previousUnreadIdsByUser.set(userId, previousUnreadIds);
  let windowFocused = document.hasFocus();

  const onFocus = () => {
    windowFocused = true;
  };
  const onBlur = () => {
    windowFocused = false;
  };
  window.addEventListener('focus', onFocus);
  window.addEventListener('blur', onBlur);

  const unsubNotificationClick = window.App.onNotificationClicked((sessionId: string) => {
    navigateToChat(sessionId);
  });

  // Rooms + per-room message streams come from the domain resources (the
  // validated Dexie read path) — the repository is never queried directly.
  const emptyUnread = () => new Map<string, { ids: Set<string>; latestTimestamp: number; peerName: string; text: string }>();

  const unread$ = p2pRoomsResource.read$({ userId }).pipe(
    switchMap(rooms => {
      if (rooms.length === 0) return of({ unreadBySession: emptyUnread() });

      return combineLatest(
        rooms.map(room => p2pMessagesResource.read$({ sessionId: room.sessionId }).pipe(map(messages => ({ room, messages })))),
      ).pipe(
        map(perRoom => {
          const unreadBySession = emptyUnread();

          for (const { room, messages } of perRoom) {
            const unreadMessages = messages.filter(
              m =>
                m.status.direction === 'incoming' &&
                m.status.state === 'new' &&
                chatMessageService.isStandaloneMessage(m.content),
            );

            const ids = new Set(unreadMessages.map(m => m.messageId));
            const latest = unreadMessages.at(-1);

            unreadBySession.set(room.sessionId, {
              ids,
              latestTimestamp: latest?.timestamp ?? 0,
              peerName: room.peerUsername || room.sessionId.slice(0, 8),
              text: latest ? chatMessageService.getSearchableText(latest.content) : '',
            });
          }

          return { unreadBySession };
        }),
      );
    }),
  );

  const subscription = unread$.pipe(withLatestFrom(notificationPreferencesResource.read$({}))).subscribe({
    next([{ unreadBySession }, preferences]) {
      const activeChatId = getActiveChatId();
      let totalUnread = 0;

      for (const [sessionId, data] of unreadBySession) {
        totalUnread += data.ids.size;

        const prevIds = previousUnreadIds.get(sessionId) ?? new Set();
        const newIds = new Set([...data.ids].filter(id => !prevIds.has(id)));

        const isChatInFocus = sessionId === activeChatId && windowFocused;
        if (preferences.enabled && newIds.size > 0 && !isChatInFocus && data.latestTimestamp >= freshSince) {
          const labels = getLabels();
          window.App.showNotification({
            id: sessionId,
            title: preferences.showsText ? data.peerName : labels.hiddenTitle,
            body: preferences.showsText && data.text ? data.text : labels.newMessage,
          });
        }

        if (data.ids.size === 0) {
          window.App.clearNotificationsForSession(sessionId);
        }
      }

      for (const sessionId of previousUnreadIds.keys()) {
        if (!unreadBySession.has(sessionId)) {
          window.App.clearNotificationsForSession(sessionId);
        }
      }

      window.App.setBadgeCount(totalUnread);

      previousUnreadIds = new Map([...unreadBySession].map(([sid, data]) => [sid, data.ids]));
      previousUnreadIdsByUser.set(userId, previousUnreadIds);
    },
  });

  return {
    dispose() {
      subscription.unsubscribe();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
      unsubNotificationClick();
      window.App.setBadgeCount(0);
    },
  };
};
