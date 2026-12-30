import {
  deriveSlotAccountPublicKey,
  ensureSubstrateSlotSr25519Ready,
  signSlotAccountSecret,
} from '@novasamatech/statement-store';
import { shuffle } from 'lodash-es';
import { toHex } from 'polkadot-api/utils';

import { type StorageAllowanceOutcome } from '@/domains/application';
import { chainService } from '@/domains/network';
import { hopGateway } from '../hop/gateway';
import { hopService } from '../hop/service';
import { type HopConnection, type HopSigner } from '../hop/types';
import { deleteStoredFile, storeSentFile } from '../p2p/repository';
import { photoGateway } from '../photo/gateway';
import { type Photo, type PhotoFailure, type PhotoProblem, type PhotoUploadStage } from '../photo/types';
import { type ChatSession, type FileAttachment } from '../session/types';

const MAX_SERVERS = 3;
const ALLOWANCE_POLL_MS = 3_000;
const ALLOWANCE_ACTIVE_TIMEOUT_MS = 60_000;

export type StorageAllowance = {
  readKeys: () => Promise<Uint8Array[]>;
  /** Asks the phone. Rejects when it does not answer. */
  request: () => Promise<StorageAllowanceOutcome>;
};

type UploadOptions = { onStage: (stage: PhotoUploadStage) => void; signal: AbortSignal };

type UploadDeps = { servers: string[]; connect: (url: string) => Promise<HopConnection>; pollMs: number };

function preparePhoto(file: Blob): Promise<Photo | PhotoProblem> {
  return photoGateway.preparePhoto(file);
}

async function findSigner(connection: HopConnection, keys: Uint8Array[]): Promise<HopSigner | null> {
  for (const key of keys) {
    const publicKey = deriveSlotAccountPublicKey(key);
    if (await connection.canSubmit(publicKey)) return { publicKey, sign: payload => signSlotAccountSecret(key, payload) };
  }

  return null;
}

/** A permission just given takes a few blocks to reach the chain that stores the files. */
async function waitForSigner(
  connection: HopConnection,
  allowance: StorageAllowance,
  pollMs: number,
  signal: AbortSignal,
): Promise<HopSigner> {
  const deadline = Date.now() + ALLOWANCE_ACTIVE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const signer = await findSigner(connection, await allowance.readKeys());
    if (signer) return signer;
    signal.throwIfAborted();
    await new Promise(resolve => setTimeout(resolve, pollMs));
  }

  throw new Error('[photo] the permission from the phone is not active yet');
}

async function submitFile(
  connection: HopConnection,
  signer: HopSigner,
  ticket: Uint8Array,
  bytes: Uint8Array,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const { encryptionKey, recipient } = hopService.deriveTicketKeys(ticket);

  async function submitEntry(plaintext: Uint8Array): Promise<Uint8Array> {
    signal.throwIfAborted();
    const encrypted = hopService.encrypt(plaintext, encryptionKey);
    await connection.submit(hopService.submitParams(encrypted, recipient, signer, Date.now()));

    return hopService.hash256(encrypted);
  }

  const chunks = hopService.splitChunks(bytes);
  if (chunks.length === 0) return submitEntry(hopService.inlineEntry(bytes));

  const hashes: Uint8Array[] = [];
  for (const chunk of chunks) hashes.push(await submitEntry(chunk));

  return submitEntry(hopService.chunkedEntry(bytes.length, hashes));
}

/**
 * Stores an encrypted photo where the contact's app fetches it, moving to another server when one fails. Asks the phone
 * at most once. Rejects only when `signal` aborts.
 */
async function uploadPhoto(
  photo: Photo,
  allowance: StorageAllowance,
  { onStage, signal }: UploadOptions,
  {
    servers = chainService.getBulletin().hopNodes ?? [],
    connect = hopGateway.connect,
    pollMs = ALLOWANCE_POLL_MS,
  }: Partial<UploadDeps> = {},
): Promise<FileAttachment | PhotoFailure> {
  await ensureSubstrateSlotSr25519Ready();
  const ticket = hopService.createTicket();
  let wasAsked = false;

  for (const server of shuffle(servers).slice(0, MAX_SERVERS)) {
    signal.throwIfAborted();
    onStage('uploading');
    let connection: HopConnection | undefined;
    try {
      connection = await connect(server);
      let signer = await findSigner(connection, await allowance.readKeys());
      if (!signer && !wasAsked) {
        signal.throwIfAborted();
        onStage('phone');
        const outcome = await allowance.request().catch(() => 'noAnswer' as const);
        if (outcome === 'noAnswer') return 'phoneUnavailable';
        if (outcome !== 'allocated') return outcome === 'declined' ? 'declined' : 'noAllowance';
        wasAsked = true;
        onStage('uploading');
      }
      signer ??= await waitForSigner(connection, allowance, pollMs, signal);
      const identifier = await submitFile(connection, signer, ticket, photo.bytes, signal);

      return {
        identifier,
        claimTicket: ticket,
        nodeEndpoint: server,
        meta: {
          type: 'image',
          mimeType: photo.mimeType,
          fileSize: photo.bytes.length,
          width: photo.width,
          height: photo.height,
          blurhash: photo.blurhash,
        },
      };
    } catch (error) {
      signal.throwIfAborted();
      console.warn('[photo] upload failed on %s: %s', server, error instanceof Error ? error.message : 'unknown error');
    } finally {
      connection?.close();
    }
  }

  return 'network';
}

type SendParams = { session: Pick<ChatSession, 'sendMessage'>; photo: Photo; attachment: FileAttachment; caption: string };

/** Sends an uploaded photo. The computer keeps its own copy, because a file can be fetched only once and that is for the contact. */
async function sendPhoto({ session, photo, attachment, caption }: SendParams): Promise<void> {
  const identifierHex = toHex(attachment.identifier);
  await storeSentFile({ identifierHex, mimeType: photo.mimeType, bytes: photo.bytes, downloadedAt: Date.now() });

  try {
    await session.sendMessage({ type: 'richText', text: caption || undefined, attachments: [attachment] });
  } catch (error) {
    await deleteStoredFile(identifierHex);
    throw error;
  }
}

export const photoUseCase = { preparePhoto, uploadPhoto, sendPhoto };
