import { createDexieDatabase } from '@/shared/dexie';
import { type ChatMessage } from '../session/types';

import { type P2PChatRequest, type P2PRoom } from './types';

export type DownloadedFileBlob = {
  identifierHex: string;
  mimeType: string;
  bytes: Uint8Array;
  downloadedAt: number;
};

/** An id that must never be stored again: a message that disappeared, or one its author deleted. */
type MessageTombstone = { key: string; createdAt: number };

export const p2pChatDatabase = createDexieDatabase<{
  rooms: P2PRoom;
  messages: ChatMessage;
  requests: P2PChatRequest;
  downloadedFiles: DownloadedFileBlob;
  tombstones: MessageTombstone;
}>({
  name: 'p2p-chat',
  version: 1,
  schema: {
    rooms: 'sessionId, peerId, userId, lastUpdate',
    messages: 'messageId, sessionId, lastUpdate, expiresAt',
    requests: 'requestId, peerId, userId, lastUpdate',
    downloadedFiles: 'identifierHex, downloadedAt',
    tombstones: 'key',
  },
});

/** Wipes every chat row, so nothing stays readable on this computer after the user unpairs it. */
export const clearAllP2PChatStorage = async (): Promise<void> => {
  await Promise.all([
    p2pChatDatabase.rooms.clear(),
    p2pChatDatabase.messages.clear(),
    p2pChatDatabase.requests.clear(),
    p2pChatDatabase.downloadedFiles.clear(),
    p2pChatDatabase.tombstones.clear(),
  ]);
};

// ── Changed-since queries ───────────────────────────────────────────────
// device-sync's collector uses these to gather entities whose `lastUpdate`
// advanced past the last sync watermark. Write-side callers bump
// `lastUpdate` via `p2pService.stamp*` so mutations stay visible to sync.

export function listMessagesChangedSince(timestamp: number): Promise<ChatMessage[]> {
  return p2pChatDatabase.messages.where('lastUpdate').above(timestamp).toArray();
}

export function listRequestsChangedSince(timestamp: number): Promise<P2PChatRequest[]> {
  return p2pChatDatabase.requests.where('lastUpdate').above(timestamp).toArray();
}

/** Rooms the user blocked or unblocked on this computer. A block that came from the phone carries no `blockChangedAt`. */
export function listBlocksChangedSince(timestamp: number): Promise<P2PRoom[]> {
  return p2pChatDatabase.rooms.filter(room => (room.blockChangedAt ?? 0) > timestamp).toArray();
}

/** Full-table read for the chat search use case. */
export function listAllP2PMessages(): Promise<ChatMessage[]> {
  return p2pChatDatabase.messages.toArray();
}

// ── Blocking ────────────────────────────────────────────────────────────

/**
 * Peers this user has blocked on this device. The single definition of "blocked":
 * both enforcement paths — the live V2 session manager and the device-sync applier —
 * read the rule from here rather than re-deriving it against `isBlocked`.
 *
 * A block made on either device reaches the other through device sync.
 */
export async function listBlockedPeerIds(userId: string): Promise<string[]> {
  const blockedRooms = await p2pChatDatabase.rooms
    .where('userId')
    .equals(userId)
    .filter(room => room.isBlocked === true)
    .toArray();

  return blockedRooms.map(room => room.peerId);
}

// ── Downloaded files ────────────────────────────────────────────────────

/** Keeps a file only while its message exists: the message may have disappeared during the download. */
export async function storeDownloadedFile(messageId: string, file: DownloadedFileBlob): Promise<void> {
  const { messages, downloadedFiles } = p2pChatDatabase;

  await messages.db.transaction('rw', [messages, downloadedFiles], async () => {
    if (await messages.get(messageId)) await downloadedFiles.put(file);
  });
}

/** Keeps the file of a message about to be sent, so its bubble finds the photo as soon as it appears. */
export async function storeSentFile(file: DownloadedFileBlob): Promise<void> {
  await p2pChatDatabase.downloadedFiles.put(file);
}

export function deleteStoredFile(identifierHex: string): Promise<void> {
  return p2pChatDatabase.downloadedFiles.delete(identifierHex);
}

export function getDownloadedFile(identifierHex: string): Promise<DownloadedFileBlob | undefined> {
  return p2pChatDatabase.downloadedFiles.get(identifierHex);
}
