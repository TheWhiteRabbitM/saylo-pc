import { liveQuery } from 'dexie';
import { produce } from 'immer';
import { toHex } from 'polkadot-api/utils';
import { Observable, from, map, of, switchMap, take, tap } from 'rxjs';
import * as v from 'valibot';

import { createStreamResource } from '@/shared/resource';
/* eslint-disable-next-line boundaries/dependencies -- leaf signal module; importing
   via @/domains/device-sync index would create a cycle (device-sync/applier
   imports chat/p2p/repository). */
import { signalLocalChange } from '@/domains/device-sync/localChangeSignal';
import { sayloMetaService } from '../saylo-meta/service';
import { chatMessageService } from '../session/service';
import { type ChatMessage, type MessageContent, type MessagePosition } from '../session/types';

import { p2pChatDatabase } from './repository';
import { P2PChatRequestSchema, P2PRoomSchema, PersistedChatMessageSchema } from './schemas';
import { p2pService } from './service';
import { type P2PChatRequest, type P2PRoom } from './types';

// Persisted rows read back from Dexie cross a trust boundary — filter out
// anything that fails its schema instead of letting one corrupt row poison
// the stream (see `schemas.ts § Persisted Dexie rows`).
function keepValidRows<T>(rows: T[], schema: v.GenericSchema, table: string): T[] {
  const valid = rows.filter(row => v.is(schema, row));
  if (valid.length !== rows.length) {
    console.warn('[p2p-chat] dropped %d corrupt %s row(s) on read', rows.length - valid.length, table);
  }

  return valid;
}

// ── Messages ────────────────────────────────────────────────────────────

const sortMessages = (a: ChatMessage, b: ChatMessage) => a.timestamp - b.timestamp;

export const p2pMessagesResource = createStreamResource<{ sessionId: string }>({
  key: ({ sessionId }) => sessionId,
})
  .subscribe<ChatMessage[]>(({ sessionId }) => {
    return new Observable<ChatMessage[]>(s => {
      const getQuery = () =>
        p2pChatDatabase.messages
          .where('sessionId')
          .equals(sessionId)
          .toArray()
          .then(x =>
            sayloMetaService
              .toVisibleMessages(keepValidRows(x, PersistedChatMessageSchema, 'message'), Date.now())
              .sort(sortMessages),
          );

      const query = liveQuery(getQuery);
      const subscription = query.subscribe(x => s.next(x));

      getQuery().then(x => s.next(x));

      return () => subscription.unsubscribe();
    });
  })
  .mock(() => of([]))
  .cache<Record<string, ChatMessage[]>>({
    initial: {},
    map(cache, messages, { sessionId }) {
      return produce(cache, draft => {
        draft[sessionId] = messages;
      });
    },
  })
  .build();

// ── Message writes ──────────────────────────────────────────────────────

// An author may delete only their own message, so the direction is part of the key: a peer that
// names one of our ids tombstones nothing of ours.
function deletionKey(sessionId: string, direction: ChatMessage['status']['direction'], messageId: string): string {
  return `${sessionId}/${direction}/${messageId}`;
}

function attachmentKeys(content: MessageContent): string[] {
  if (content.type !== 'richText') return [];

  return (content.attachments ?? []).map(attachment => toHex(attachment.identifier));
}

async function removeMessages(messages: ChatMessage[]): Promise<void> {
  await p2pChatDatabase.messages.bulkDelete(messages.map(message => message.messageId));
  await p2pChatDatabase.downloadedFiles.bulkDelete(messages.flatMap(message => attachmentKeys(message.content)));
}

/**
 * The only way a chat message enters the table, live or synced. Refuses what already disappeared
 * or was deleted, starts the countdown of a disappearing message at `countdownFrom`, follows the
 * peer's timer and carries out a deletion. A re-write never regresses the status and never gives
 * a message more time.
 */
export async function storeP2PMessage(message: ChatMessage, countdownFrom: number): Promise<void> {
  const { messages, rooms, tombstones, downloadedFiles } = p2pChatDatabase;

  await messages.db.transaction('rw', [messages, rooms, tombstones, downloadedFiles], async () => {
    const { messageId, sessionId, content } = message;
    const { direction } = message.status;
    if (await tombstones.get(messageId)) return;
    if (sayloMetaService.isDeletable(content) && (await tombstones.get(deletionKey(sessionId, direction, messageId)))) return;

    if (sayloMetaService.isDeletion(content)) {
      const targetId = content.messageId;
      await tombstones.put({ key: deletionKey(sessionId, direction, targetId), createdAt: Date.now() });
      const target = await messages.get(targetId);
      if (
        target?.sessionId === sessionId &&
        target.status.direction === direction &&
        sayloMetaService.isDeletable(target.content)
      ) {
        const edits = await messages
          .where('sessionId')
          .equals(sessionId)
          .filter(
            row => row.content.type === 'edit' && row.content.messageId === targetId && !sayloMetaService.isDeletion(row.content),
          )
          .toArray();
        await removeMessages([target, ...edits]);
      }
    }

    const existing = await messages.get(messageId);
    const status =
      existing && !chatMessageService.shouldUpgradeStatus(existing.status, message.status) ? existing.status : message.status;

    const timer = sayloMetaService.timerOf(content);
    const expiresAt = existing?.expiresAt ?? (timer ? countdownFrom + timer * 1000 : undefined);
    if (expiresAt !== undefined && expiresAt <= Date.now()) {
      await tombstones.put({ key: messageId, createdAt: Date.now() });

      return;
    }
    await messages.put(p2pService.stampMessage({ ...message, status, ...(expiresAt !== undefined && { expiresAt }) }));

    if (timer !== null && !existing) {
      const room = await rooms.get(sessionId);
      if (room && (room.expireSetAt ?? 0) <= message.timestamp) {
        await rooms.update(sessionId, { expireAfter: timer, expireSetAt: message.timestamp });
      }
    }
  });
}

/** Deletes every disappearing message whose time is over, with its files. Returns how many went. */
export async function deleteExpiredP2PMessages(now: number): Promise<number> {
  const { messages, tombstones, downloadedFiles } = p2pChatDatabase;

  return messages.db.transaction('rw', [messages, tombstones, downloadedFiles], async () => {
    const expired = await messages.where('expiresAt').belowOrEqual(now).toArray();
    if (expired.length === 0) return 0;
    await tombstones.bulkPut(expired.map(({ messageId }) => ({ key: messageId, createdAt: now })));
    await removeMessages(expired);

    return expired.length;
  });
}

export function createP2PMessage(message: ChatMessage): Observable<{ messageId: string }> {
  return from(storeP2PMessage(message, Date.now())).pipe(
    tap(() => signalLocalChange()),
    map(() => ({ messageId: message.messageId })),
    take(1),
  );
}

export function updateP2PMessageStatus({
  messageId,
  status,
}: {
  messageId: string;
  sessionId: string;
  status: ChatMessage['status'];
}): Observable<null> {
  return from(p2pChatDatabase.messages.update(messageId, { status, lastUpdate: Date.now() })).pipe(
    tap(() => signalLocalChange()),
    map(() => null),
    take(1),
  );
}

export function deleteP2PMessage({ messageId }: { messageId: string }): Observable<null> {
  return from(p2pChatDatabase.messages.delete(messageId)).pipe(
    tap(() => signalLocalChange()),
    map(() => null),
    take(1),
  );
}

export function deleteP2PMessages({ sessionId }: { sessionId: string }): Observable<null> {
  return from(p2pChatDatabase.messages.where('sessionId').equals(sessionId).delete()).pipe(
    map(() => null),
    take(1),
  );
}

export function markP2PMessagesAsRead({ sessionId }: { sessionId: string }): Observable<null> {
  return from(p2pChatDatabase.messages.where('sessionId').equals(sessionId).toArray()).pipe(
    map(messages =>
      messages
        .filter(m => m.status.direction === 'incoming' && m.status.state === 'new')
        .map(m => ({
          ...m,
          status: m.status.direction === 'incoming' ? { ...m.status, state: 'seen' as const } : m.status,
        })),
    ),
    switchMap(messages =>
      messages.length ? from(p2pChatDatabase.messages.bulkPut(messages.map(p2pService.stampMessage))) : of(null),
    ),
    tap(() => signalLocalChange()),
    map(() => null),
    take(1),
  );
}

/**
 * Advance outgoing messages older than `before` from `sent` to `delivered`.
 *
 * The peer acknowledges an outgoing BATCH, which carries every message they haven't acked
 * yet — so one ack covers all of them. Messages sent in the current session run resolve
 * individually through their own delivery waiter; `before` is the session start, which keeps
 * this from marking a live message delivered on the strength of an ack for an older batch.
 */
export function markP2PMessagesAsDelivered({ sessionId, before }: { sessionId: string; before: number }): Observable<null> {
  return from(p2pChatDatabase.messages.where('sessionId').equals(sessionId).toArray()).pipe(
    map(messages =>
      messages
        .filter(m => m.status.direction === 'outgoing' && m.status.state === 'sent' && m.timestamp < before)
        .map(m => ({
          ...m,
          status: m.status.direction === 'outgoing' ? { ...m.status, state: 'delivered' as const } : m.status,
        })),
    ),
    switchMap(messages =>
      messages.length ? from(p2pChatDatabase.messages.bulkPut(messages.map(p2pService.stampMessage))) : of(null),
    ),
    tap(() => signalLocalChange()),
    map(() => null),
    take(1),
  );
}

// ── Rooms ───────────────────────────────────────────────────────────────

export const p2pRoomsResource = createStreamResource<{ userId: string }>({
  key: ({ userId }) => userId,
})
  .subscribe<P2PRoom[]>(({ userId }) => {
    return new Observable<P2PRoom[]>(s => {
      const getQuery = () =>
        p2pChatDatabase.rooms
          .where('userId')
          .equals(userId)
          .toArray()
          .then(x => keepValidRows(x, P2PRoomSchema, 'room'));

      const query = liveQuery(getQuery);
      const subscription = query.subscribe(x => s.next(x));

      getQuery().then(x => s.next(x));

      return () => subscription.unsubscribe();
    });
  })
  .mock(() => of([]))
  .cache<Record<string, P2PRoom[]>>({
    initial: {},
    map(cache, rooms, { userId }) {
      return produce(cache, draft => {
        draft[userId] = rooms;
      });
    },
  })
  .build();

export function createP2PRoom(room: P2PRoom): Observable<{ room: P2PRoom; status: 'New' | 'Exists' }> {
  const existing = from(p2pChatDatabase.rooms.where('sessionId').equals(room.sessionId).first());

  return existing.pipe(
    switchMap(ex => {
      if (ex) {
        // Update userId if session was re-paired with a different account
        if (ex.userId !== room.userId) {
          return from(p2pChatDatabase.rooms.update(room.sessionId, { userId: room.userId, lastUpdate: Date.now() })).pipe(
            map(() => ({ room: { ...ex, userId: room.userId }, status: 'Exists' as const })),
          );
        }

        return from([{ room: ex, status: 'Exists' as const }]);
      }

      return from(p2pChatDatabase.rooms.add(p2pService.stampRoom(room))).pipe(map(() => ({ room, status: 'New' as const })));
    }),
    take(1),
  );
}

export function deleteP2PRoom({ sessionId }: { sessionId: string }): Observable<null> {
  return from(p2pChatDatabase.rooms.delete(sessionId)).pipe(
    map(() => null),
    take(1),
  );
}

export function setP2PRoomBlocked({ sessionId, isBlocked }: { sessionId: string; isBlocked: boolean }): Observable<null> {
  return from(p2pChatDatabase.rooms.update(sessionId, { isBlocked, blockChangedAt: Date.now() })).pipe(
    tap(() => signalLocalChange()),
    map(() => null),
    take(1),
  );
}

// Device-local and never synced, so neither stamps `lastUpdate` nor calls `signalLocalChange`:
// either would hand the field to device-sync.
function advanceP2PRoomPosition(
  field: 'peerSeen' | 'lastSentSeen',
  { sessionId, position }: { sessionId: string; position: MessagePosition },
): Observable<null> {
  const write = p2pChatDatabase.rooms.db.transaction('rw', p2pChatDatabase.rooms, async () => {
    const room = await p2pChatDatabase.rooms.get(sessionId);
    if (!room) return;
    const stored = room[field];
    if (stored && chatMessageService.compareMessagePositions(stored, position) >= 0) return;
    await p2pChatDatabase.rooms.update(sessionId, { [field]: position });
  });

  return from(write).pipe(
    map(() => null),
    take(1),
  );
}

export function advanceP2PRoomPeerSeen(params: { sessionId: string; position: MessagePosition }): Observable<null> {
  return advanceP2PRoomPosition('peerSeen', params);
}

export function advanceP2PRoomLastSentSeen(params: { sessionId: string; position: MessagePosition }): Observable<null> {
  return advanceP2PRoomPosition('lastSentSeen', params);
}

// ── Requests ────────────────────────────────────────────────────────────

export const p2pRequestsResource = createStreamResource<{ userId: string }>({
  key: ({ userId }) => userId,
})
  .subscribe<P2PChatRequest[]>(({ userId }) => {
    return new Observable<P2PChatRequest[]>(s => {
      const getQuery = () =>
        p2pChatDatabase.requests
          .where('userId')
          .equals(userId)
          .toArray()
          .then(x =>
            keepValidRows(x, P2PChatRequestSchema, 'request').map(request => ({
              ...request,
              welcomeMessage: sayloMetaService.toVisibleWelcome(request.welcomeMessage),
            })),
          );

      const query = liveQuery(getQuery);
      const subscription = query.subscribe(x => s.next(x));

      getQuery().then(x => s.next(x));

      return () => subscription.unsubscribe();
    });
  })
  .mock(() => of([]))
  .cache<Record<string, P2PChatRequest[]>>({
    initial: {},
    map(cache, reqs, { userId }) {
      return produce(cache, draft => {
        draft[userId] = reqs;
      });
    },
  })
  .build();

export function upsertP2PRequest(request: P2PChatRequest): Observable<null> {
  return from(p2pChatDatabase.requests.put(p2pService.stampRequest(request))).pipe(
    map(() => null),
    take(1),
  );
}
