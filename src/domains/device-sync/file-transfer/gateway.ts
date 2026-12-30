import { sha256 } from '@noble/hashes/sha2.js';
import { type CodecType } from 'scale-ts';

import { DataChannelMessageCodec } from '@/shared/peer-channel';
import { SyncFileMessageCodec } from '../schemas';

import { DEVICE_SYNC_FILE_USE_CASE_ID, FILE_NO_RESPONSE_TIMEOUT_MS, MAX_FILE_BYTES } from './constants';
import { type FileClient, type FileRequest, type FileResult } from './types';

type SyncFileMessage = CodecType<typeof SyncFileMessageCodec>;

type Transfer = {
  requestId: number;
  buffer: Uint8Array;
  hash: Uint8Array | null;
  received: number;
  finish: (result: FileResult) => void;
  timer: ReturnType<typeof setTimeout> | undefined;
};

function areEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

/**
 * Asks one own device for files over an open data channel, one at a time. Serves none: SayLo for Android never asks
 * a computer for a file, not even for a photo that was sent from here.
 */
function createFileClient(
  channel: RTCDataChannel,
  { noResponseTimeoutMs = FILE_NO_RESPONSE_TIMEOUT_MS, maxBytes = MAX_FILE_BYTES } = {},
): FileClient {
  let lastRequestId = 0;
  let isClosed = false;
  let current: Transfer | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  function send(message: SyncFileMessage): boolean {
    if (isClosed || channel.readyState !== 'open') return false;
    const envelope = DataChannelMessageCodec.enc({ id: DEVICE_SYNC_FILE_USE_CASE_ID, data: SyncFileMessageCodec.enc(message) });
    try {
      channel.send(new Uint8Array(envelope));

      return true;
    } catch (error) {
      console.warn('[device-sync-file] send failed: %s', error instanceof Error ? error.message : String(error));

      return false;
    }
  }

  function settle(transfer: Transfer, result: FileResult): void {
    if (current !== transfer) return;
    clearTimeout(transfer.timer);
    current = null;
    transfer.finish(result);
  }

  function abort(transfer: Transfer, status: 'failed' | 'tooLarge'): void {
    send({ tag: 'CancelFilesRequest', value: transfer.requestId });
    settle(transfer, { status });
  }

  function expectMore(transfer: Transfer): void {
    clearTimeout(transfer.timer);
    transfer.timer = setTimeout(() => abort(transfer, 'failed'), noResponseTimeoutMs);
  }

  function start({ messageId, identifier }: FileRequest): Promise<FileResult> {
    return new Promise(finish => {
      const transfer: Transfer = {
        requestId: ++lastRequestId,
        buffer: new Uint8Array(),
        hash: null,
        received: 0,
        finish,
        timer: undefined,
      };
      current = transfer;
      const isSent = send({
        tag: 'FilesRequest',
        value: {
          requestId: transfer.requestId,
          files: [{ file: { tag: 'MessageAttachment', value: { messageId, identifier } }, offset: 0n }],
        },
      });
      if (isSent) expectMore(transfer);
      else settle(transfer, { status: 'offline' });
    });
  }

  function onResponse(transfer: Transfer, message: SyncFileMessage): void {
    switch (message.tag) {
      case 'Header': {
        if (transfer.hash) return abort(transfer, 'failed');
        if (message.value.totalSize > BigInt(maxBytes)) return abort(transfer, 'tooLarge');
        transfer.buffer = new Uint8Array(Number(message.value.totalSize));
        transfer.hash = message.value.fileHash;

        return expectMore(transfer);
      }
      case 'Chunk': {
        const { offset, data } = message.value;
        const isNext = transfer.hash && offset === BigInt(transfer.received);
        if (!isNext || transfer.received + data.length > transfer.buffer.length) return abort(transfer, 'failed');
        transfer.buffer.set(data, transfer.received);
        transfer.received += data.length;

        return expectMore(transfer);
      }
      case 'Unavailable':
        return settle(transfer, { status: message.value.reason.tag === 'DOWNLOADING' ? 'downloading' : 'notStored' });
      case 'Completed': {
        const isWhole =
          transfer.hash && transfer.received === transfer.buffer.length && areEqual(sha256(transfer.buffer), transfer.hash);

        return settle(transfer, isWhole ? { status: 'received', bytes: transfer.buffer } : { status: 'failed' });
      }
    }
  }

  function onMessage(event: MessageEvent<ArrayBuffer | Uint8Array>): void {
    let message: SyncFileMessage;
    try {
      const envelope = DataChannelMessageCodec.dec(event.data);
      if (envelope.id !== DEVICE_SYNC_FILE_USE_CASE_ID) return;
      message = SyncFileMessageCodec.dec(envelope.data);
    } catch {
      console.warn('[device-sync-file] dropped a message that could not be decoded');

      return;
    }

    switch (message.tag) {
      case 'FilesRequest':
      case 'AvailabilityRequest':
        return refuse(message);
      case 'CancelFilesRequest':
      case 'AvailabilityResponse':
        return;
      case 'Completed':
        if (current?.requestId === message.value) onResponse(current, message);

        return;
      default:
        if (current?.requestId === message.value.requestId) onResponse(current, message);
    }
  }

  function refuse(message: Extract<SyncFileMessage, { tag: 'FilesRequest' | 'AvailabilityRequest' }>): void {
    const { requestId, files } = message.value;
    const reason = { tag: 'NOT_STORED' as const, value: undefined };
    if (message.tag === 'AvailabilityRequest') {
      const availability = files.map(() => ({ tag: 'Unavailable' as const, value: reason }));
      send({ tag: 'AvailabilityResponse', value: { requestId, availability } });

      return;
    }
    for (const fileIndex of files.keys()) send({ tag: 'Unavailable', value: { requestId, fileIndex, reason } });
    send({ tag: 'Completed', value: requestId });
  }

  function close(): void {
    if (isClosed) return;
    isClosed = true;
    channel.removeEventListener('message', onMessage);
    channel.removeEventListener('close', close);
    if (current) settle(current, { status: 'offline' });
  }

  channel.addEventListener('message', onMessage);
  channel.addEventListener('close', close);

  return {
    request: request => {
      const result = queue.then(() => start(request));
      queue = result;

      return result;
    },
    close,
  };
}

// The clients of the data channels open right now. The orchestrator owns their lifetime.
const openClients = new Set<FileClient>();

function openFileClient(channel: RTCDataChannel): FileClient {
  const client = createFileClient(channel);
  openClients.add(client);

  return {
    request: client.request,
    close: () => {
      openClients.delete(client);
      client.close();
    },
  };
}

async function requestFile(request: FileRequest): Promise<FileResult> {
  let result: FileResult = { status: 'offline' };
  for (const client of [...openClients]) {
    result = await client.request(request);
    if (result.status === 'received') break;
  }

  return result;
}

export const fileTransferGateway = { createFileClient, openFileClient, requestFile };
