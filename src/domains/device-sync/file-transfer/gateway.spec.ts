import { sha256 } from '@noble/hashes/sha2.js';
import { type CodecType } from 'scale-ts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DataChannelMessageCodec } from '@/shared/peer-channel';
import { SyncFileMessageCodec } from '../schemas';

import { DEVICE_SYNC_FILE_USE_CASE_ID } from './constants';
import { fileTransferGateway } from './gateway';

type SyncFileMessage = CodecType<typeof SyncFileMessageCodec>;

const FILE = { messageId: 'm1', identifier: new Uint8Array([1, 2]) };

function setup(options?: { noResponseTimeoutMs?: number; maxBytes?: number }) {
  const sent: SyncFileMessage[] = [];
  const channel = Object.assign(new EventTarget(), {
    readyState: 'open',
    send: (bytes: Uint8Array) => {
      const envelope = DataChannelMessageCodec.dec(bytes);
      expect(envelope.id).toBe(DEVICE_SYNC_FILE_USE_CASE_ID);
      sent.push(SyncFileMessageCodec.dec(envelope.data));
    },
  });
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- the client uses only these members of a channel
  const client = fileTransferGateway.createFileClient(channel as unknown as RTCDataChannel, options);
  const receive = (message: SyncFileMessage) => {
    const data = DataChannelMessageCodec.enc({ id: DEVICE_SYNC_FILE_USE_CASE_ID, data: SyncFileMessageCodec.enc(message) });
    channel.dispatchEvent(new MessageEvent('message', { data }));
  };
  const header = (file: Uint8Array, requestId = 1): SyncFileMessage => ({
    tag: 'Header',
    value: { requestId, fileIndex: 0, totalSize: BigInt(file.length), fileHash: sha256(file) },
  });
  const chunk = (offset: number, data: Uint8Array, requestId = 1): SyncFileMessage => ({
    tag: 'Chunk',
    value: { requestId, fileIndex: 0, offset: BigInt(offset), data },
  });

  return { channel, client, sent, receive, header, chunk };
}

const started = async (sent: SyncFileMessage[], count = 1) => vi.waitFor(() => expect(sent.length).toBeGreaterThanOrEqual(count));

afterEach(() => vi.useRealTimers());

describe('fileTransferGateway.createFileClient', () => {
  it('assembles the chunks and checks the hash', async () => {
    const { client, sent, receive, header, chunk } = setup();
    const file = new Uint8Array([1, 2, 3, 4, 5]);
    const result = client.request(FILE);
    await started(sent);
    expect(sent[0]).toEqual({
      tag: 'FilesRequest',
      value: { requestId: 1, files: [{ file: { tag: 'MessageAttachment', value: FILE }, offset: 0n }] },
    });

    receive(header(file));
    receive(chunk(0, file.slice(0, 3)));
    receive(chunk(3, file.slice(3)));
    receive({ tag: 'Completed', value: 1 });

    await expect(result).resolves.toEqual({ status: 'received', bytes: file });
  });

  it('refuses a file whose bytes do not match its hash', async () => {
    const { client, sent, receive, header, chunk } = setup();
    const result = client.request(FILE);
    await started(sent);
    receive(header(new Uint8Array([1, 2])));
    receive(chunk(0, new Uint8Array([1, 9])));
    receive({ tag: 'Completed', value: 1 });

    await expect(result).resolves.toEqual({ status: 'failed' });
  });

  it('cancels a file above the limit before any byte of it arrives', async () => {
    const { client, sent, receive, header } = setup({ maxBytes: 4 });
    const result = client.request(FILE);
    await started(sent);
    receive(header(new Uint8Array(5)));

    await expect(result).resolves.toEqual({ status: 'tooLarge' });
    expect(sent.at(-1)).toEqual({ tag: 'CancelFilesRequest', value: 1 });
  });

  it('refuses a chunk that runs past the announced size', async () => {
    const { client, sent, receive, header, chunk } = setup();
    const result = client.request(FILE);
    await started(sent);
    receive(header(new Uint8Array(2)));
    receive(chunk(0, new Uint8Array(3)));

    await expect(result).resolves.toEqual({ status: 'failed' });
  });

  it.each([
    ['NOT_STORED', 'notStored'],
    ['DOWNLOADING', 'downloading'],
  ] as const)('reports %s as %s', async (tag, status) => {
    const { client, sent, receive } = setup();
    const result = client.request(FILE);
    await started(sent);
    receive({ tag: 'Unavailable', value: { requestId: 1, fileIndex: 0, reason: { tag, value: undefined } } });

    await expect(result).resolves.toEqual({ status });
  });

  it('gives up when the phone falls silent, then serves the next request', async () => {
    const { client, sent, receive } = setup({ noResponseTimeoutMs: 20 });
    const first = client.request(FILE);
    const second = client.request({ ...FILE, messageId: 'm2' });

    await expect(first).resolves.toEqual({ status: 'failed' });
    await vi.waitFor(() => expect(sent.at(-1)?.tag).toBe('FilesRequest'));
    receive({
      tag: 'Unavailable',
      value: { requestId: 2, fileIndex: 0, reason: { tag: 'NOT_STORED', value: undefined } },
    });
    await expect(second).resolves.toEqual({ status: 'notStored' });
  });

  it('ends the running request when the channel closes', async () => {
    const { channel, client, sent } = setup();
    const result = client.request(FILE);
    await started(sent);
    channel.dispatchEvent(new Event('close'));

    await expect(result).resolves.toEqual({ status: 'offline' });
    await expect(client.request(FILE)).resolves.toEqual({ status: 'offline' });
  });

  it('hands out no file of its own', () => {
    const { receive, sent } = setup();
    receive({
      tag: 'FilesRequest',
      value: { requestId: 7, files: [{ file: { tag: 'MessageAttachment', value: FILE }, offset: 0n }] },
    });

    expect(sent.map(message => message.tag)).toEqual(['Unavailable', 'Completed']);
  });
});
