import 'fake-indexeddb/auto';

import { beforeEach, describe, expect, it } from 'vitest';

import { sayloMetaService } from '../saylo-meta/service';
import { type ChatMessage, type MessageContent } from '../session/types';

import { clearAllP2PChatStorage, p2pChatDatabase } from './repository';
import { deleteExpiredP2PMessages, storeP2PMessage } from './resource';

const { messages, rooms, downloadedFiles } = p2pChatDatabase;
const HOUR = 3_600_000;

const row = (messageId: string, content: MessageContent, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  messageId,
  sessionId: 's',
  peer: { type: 'p2p', accountId: 's', name: '' },
  timestamp: Date.now(),
  content,
  status: { direction: 'incoming', state: 'new' },
  ...extra,
});
const timed = (e: string): MessageContent => ({ type: 'text', text: sayloMetaService.append('hi', { e }) });
const deletionOf = (messageId: string): MessageContent => ({
  type: 'edit',
  messageId,
  newContent: { type: 'richText', text: sayloMetaService.append('', { d: '1' }) },
});
const OUTGOING = { direction: 'outgoing', state: 'sent' } as const;

beforeEach(async () => {
  await clearAllP2PChatStorage();
  await rooms.put({ sessionId: 's', peerId: 's', peerUsername: '', userId: 'u', createdAt: 1, lastUpdate: 1 });
});

describe('storeP2PMessage', () => {
  it('starts the countdown, sets the chat timer, and a re-write gives no more time', async () => {
    const start = Date.now();
    await storeP2PMessage(row('m', timed('3600')), start);
    await storeP2PMessage(row('m', timed('3600')), start + HOUR);

    expect((await messages.get('m'))?.expiresAt).toBe(start + HOUR);
    expect((await rooms.get('s'))?.expireAfter).toBe(3600);
  });

  it('switches the chat timer off only for a newer message', async () => {
    const now = Date.now();
    await storeP2PMessage(row('m1', timed('3600'), { timestamp: now }), now);
    await storeP2PMessage(row('m0', timed('0'), { timestamp: now - 1000 }), now);
    expect((await rooms.get('s'))?.expireAfter).toBe(3600);

    await storeP2PMessage(row('m2', timed('0'), { timestamp: now + 1000 }), now);
    expect((await rooms.get('s'))?.expireAfter).toBe(0);
  });

  it('never stores a message whose time is over, nor one that disappeared here', async () => {
    await storeP2PMessage(row('old', timed('60')), Date.now() - HOUR);
    expect(await messages.count()).toBe(0);

    await storeP2PMessage(row('m', timed('60')), Date.now());
    await expect(deleteExpiredP2PMessages(Date.now() + HOUR)).resolves.toBe(1);
    await storeP2PMessage(row('m', timed('60')), Date.now());
    expect(await messages.count()).toBe(0);
  });

  it('deletes a message with its file when its author says so, in either order', async () => {
    const attachments = [
      {
        identifier: new Uint8Array([1]),
        claimTicket: new Uint8Array(),
        meta: { type: 'general' as const, mimeType: 'a/b', fileSize: 1 },
      },
    ];
    await storeP2PMessage(row('m', { type: 'richText', attachments }), Date.now());
    await downloadedFiles.put({ identifierHex: '0x01', mimeType: 'a/b', bytes: new Uint8Array(), downloadedAt: 1 });
    await storeP2PMessage(row('d', deletionOf('m')), Date.now());
    await storeP2PMessage(row('d2', deletionOf('late')), Date.now());
    await storeP2PMessage(row('late', { type: 'text', text: 'x' }), Date.now());

    expect(await messages.get('m')).toBeUndefined();
    expect(await messages.get('late')).toBeUndefined();
    expect(await downloadedFiles.count()).toBe(0);
  });

  it("ignores a peer's deletion of my message", async () => {
    await storeP2PMessage(row('mine', { type: 'text', text: 'x' }, { status: OUTGOING }), Date.now());
    await storeP2PMessage(row('d', deletionOf('mine')), Date.now());

    expect(await messages.get('mine')).toBeDefined();
  });

  it('never takes a status back', async () => {
    await storeP2PMessage(row('m', { type: 'text', text: 'x' }, { status: { direction: 'incoming', state: 'seen' } }), 1);
    await storeP2PMessage(row('m', { type: 'text', text: 'x' }), 1);

    expect((await messages.get('m'))?.status.state).toBe('seen');
  });
});
