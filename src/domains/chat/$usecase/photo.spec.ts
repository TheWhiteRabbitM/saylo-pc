import 'fake-indexeddb/auto';

import { chacha20poly1305 } from '@noble/ciphers/chacha.js';
import {
  deriveSlotAccountPublicKey,
  ensureSubstrateSlotSr25519Ready,
  verifySlotAccountSignature,
} from '@novasamatech/statement-store';
import { substrateSlotSecretFromSeedBytes } from '@novasamatech/substrate-slot-sr25519-wasm';
import { fromHex, toHex } from 'polkadot-api/utils';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { poolEntryCodec } from '../hop/schemas';
import { hopService } from '../hop/service';
import { type HopConnection, type HopSubmitParams } from '../hop/types';
import { p2pChatDatabase } from '../p2p/repository';
import { type Photo } from '../photo/types';
import { type FileAttachment } from '../session/types';

import { photoUseCase } from './photo';

const PHOTO: Photo = { bytes: new Uint8Array([1, 2, 3]), mimeType: 'image/jpeg', width: 4, height: 3, blurhash: 'hash' };
const SERVERS = ['wss://a.test', 'wss://b.test', 'wss://c.test', 'wss://d.test'];

let key: Uint8Array;

beforeAll(async () => {
  await ensureSubstrateSlotSr25519Ready();
  key = substrateSlotSecretFromSeedBytes(new Uint8Array(32).fill(7));
});

function setup({
  submit = async () => {},
  isActive = () => true,
}: { submit?: HopConnection['submit']; isActive?: () => boolean } = {}) {
  const submitted: HopSubmitParams[] = [];
  const close = vi.fn();
  const connect = vi.fn(async (): Promise<HopConnection> => ({
    canSubmit: async () => isActive(),
    submit: async params => {
      await submit(params);
      submitted.push(params);
    },
    close,
  }));
  const stages: string[] = [];
  const controller = new AbortController();
  const options = { onStage: (stage: string) => stages.push(stage), signal: controller.signal };

  return { submitted, close, connect, stages, controller, options, deps: { servers: SERVERS, connect, pollMs: 0 } };
}

const allowed = () => ({ readKeys: async () => [key], request: vi.fn() });

function decrypt(params: HopSubmitParams, ticket: Uint8Array): Uint8Array {
  const data = fromHex(params[0]);

  return chacha20poly1305(hopService.deriveTicketKeys(ticket).encryptionKey, data.slice(0, 12)).decrypt(data.slice(12));
}

function assertUploaded(result: FileAttachment | string): asserts result is FileAttachment {
  if (typeof result === 'string') throw new Error(`not uploaded: ${result}`);
}

describe('photoUseCase.uploadPhoto', () => {
  it('stores a photo the recipient can find and read, signed with the key from the phone', async () => {
    const { submitted, close, options, deps } = setup();
    const allowance = allowed();

    const result = await photoUseCase.uploadPhoto(PHOTO, allowance, options, deps);

    assertUploaded(result);
    const [params] = submitted;
    if (!params) throw new Error('nothing submitted');
    const encrypted = fromHex(params[0]);
    expect(result.identifier).toEqual(hopService.hash256(encrypted));
    expect(poolEntryCodec.dec(decrypt(params, result.claimTicket))).toEqual({
      tag: 'V1',
      value: { tag: 'Inline', value: PHOTO.bytes },
    });
    expect(
      verifySlotAccountSignature(
        hopService.submitPayload(encrypted, params[4]),
        fromHex(params[2]).slice(1),
        deriveSlotAccountPublicKey(key),
      ),
    ).toBe(true);
    expect(SERVERS).toContain(result.nodeEndpoint);
    expect(result.meta).toEqual({ type: 'image', mimeType: 'image/jpeg', fileSize: 3, width: 4, height: 3, blurhash: 'hash' });
    expect(allowance.request).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('stores a large animation in pieces and then the list of them', async () => {
    const { submitted, options, deps } = setup();
    const bytes = new Uint8Array(4_000_001).fill(9);

    const result = await photoUseCase.uploadPhoto({ ...PHOTO, bytes }, allowed(), options, deps);

    assertUploaded(result);
    expect(submitted).toHaveLength(4);
    const root = submitted[3];
    if (!root) throw new Error('no root entry');
    expect(poolEntryCodec.dec(decrypt(root, result.claimTicket))).toEqual({
      tag: 'V1',
      value: {
        tag: 'Chunked',
        value: { totalSize: 4_000_001n, chunks: submitted.slice(0, 3).map(params => hopService.hash256(fromHex(params[0]))) },
      },
    });
  });

  it('asks the phone once and waits until the permission is active', async () => {
    let checks = 0;
    const { stages, options, deps } = setup({ isActive: () => ++checks > 2 });
    const keys: Uint8Array[] = [];
    const request = vi.fn(async () => {
      keys.push(key);

      return 'allocated' as const;
    });

    const result = await photoUseCase.uploadPhoto(PHOTO, { readKeys: async () => keys, request }, options, deps);

    assertUploaded(result);
    expect(request).toHaveBeenCalledTimes(1);
    expect(stages).toEqual(['uploading', 'phone', 'uploading']);
  });

  it.each([
    ['declined', async () => 'declined' as const, 'declined'],
    ['no permission left', async () => 'unavailable' as const, 'noAllowance'],
    ['no answer', () => Promise.reject(new Error('timeout')), 'phoneUnavailable'],
  ])('uploads nothing when the phone says: %s', async (_, request, expected) => {
    const { submitted, options, deps } = setup();

    await expect(photoUseCase.uploadPhoto(PHOTO, { readKeys: async () => [], request }, options, deps)).resolves.toBe(expected);
    expect(submitted).toHaveLength(0);
  });

  it('moves to another server when one fails', async () => {
    let attempts = 0;
    const { connect, options, deps } = setup({
      submit: () => (++attempts === 1 ? Promise.reject(new Error('full')) : Promise.resolve()),
    });

    assertUploaded(await photoUseCase.uploadPhoto(PHOTO, allowed(), options, deps));
    expect(connect).toHaveBeenCalledTimes(2);
  });

  it('gives up after three servers', async () => {
    const { connect, options, deps } = setup({ submit: () => Promise.reject(new Error('full')) });

    await expect(photoUseCase.uploadPhoto(PHOTO, allowed(), options, deps)).resolves.toBe('network');
    expect(connect).toHaveBeenCalledTimes(3);
  });

  it('uploads nothing once cancelled, even when the phone answers later', async () => {
    const { submitted, controller, options, deps } = setup();
    let isAllowed = false;
    const request = async () => {
      controller.abort();
      isAllowed = true;

      return 'allocated' as const;
    };

    await expect(
      photoUseCase.uploadPhoto(PHOTO, { readKeys: async () => (isAllowed ? [key] : []), request }, options, deps),
    ).rejects.toThrow();
    expect(submitted).toHaveLength(0);
  });
});

describe('photoUseCase.sendPhoto', () => {
  const attachment: FileAttachment = {
    identifier: new Uint8Array([5]),
    claimTicket: new Uint8Array([6]),
    nodeEndpoint: 'wss://a.test',
    meta: { type: 'image', mimeType: 'image/jpeg', fileSize: 3, width: 4, height: 3 },
  };

  beforeEach(() => p2pChatDatabase.downloadedFiles.clear());

  it('has the photo on this computer before the message appears', async () => {
    const sendMessage = vi.fn(async () => {
      expect((await p2pChatDatabase.downloadedFiles.get(toHex(attachment.identifier)))?.bytes).toEqual(PHOTO.bytes);

      return { messageId: 'm1' };
    });

    await photoUseCase.sendPhoto({ session: { sendMessage }, photo: PHOTO, attachment, caption: 'hello' });

    expect(sendMessage).toHaveBeenCalledWith({ type: 'richText', text: 'hello', attachments: [attachment] });
  });

  it('leaves no file behind when the message cannot be sent', async () => {
    const sendMessage = () => Promise.reject(new Error('too large'));

    await expect(photoUseCase.sendPhoto({ session: { sendMessage }, photo: PHOTO, attachment, caption: '' })).rejects.toThrow(
      'too large',
    );
    expect(await p2pChatDatabase.downloadedFiles.count()).toBe(0);
  });
});
