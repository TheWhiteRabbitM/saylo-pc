import 'fake-indexeddb/auto';

import { beforeEach, describe, expect, it } from 'vitest';

// eslint-disable-next-line boundaries/dependencies -- a direct sub-path import, as in ../applier.ts
import { p2pChatDatabase } from '@/domains/chat/p2p/repository';

import { attachmentsUseCase } from './attachments';

const PARAMS = { messageId: 'm1', identifier: new Uint8Array([1]), mimeType: 'image/png' };
const received = async () => ({ status: 'received' as const, bytes: new Uint8Array([9]) });

beforeEach(async () => {
  await p2pChatDatabase.messages.clear();
  await p2pChatDatabase.downloadedFiles.clear();
});

describe('attachmentsUseCase.downloadAttachment', () => {
  it('keeps the file of a message that is still here', async () => {
    await p2pChatDatabase.messages.put({
      messageId: 'm1',
      sessionId: 's',
      peer: { type: 'p2p', accountId: 'a', name: '' },
      timestamp: 1,
      content: { type: 'text', text: '' },
      status: { direction: 'incoming', state: 'new' },
    });

    await expect(attachmentsUseCase.downloadAttachment(PARAMS, received)).resolves.toBe('received');
    await expect(p2pChatDatabase.downloadedFiles.get('0x01')).resolves.toMatchObject({ mimeType: 'image/png' });
  });

  it('keeps nothing when the message disappeared meanwhile', async () => {
    await attachmentsUseCase.downloadAttachment(PARAMS, received);

    await expect(p2pChatDatabase.downloadedFiles.count()).resolves.toBe(0);
  });

  it('reports why the phone did not send it', async () => {
    await expect(attachmentsUseCase.downloadAttachment(PARAMS, async () => ({ status: 'offline' }))).resolves.toBe('offline');
  });
});
