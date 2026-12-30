/** The attachment format of SayLo for Android (`data/hop`), byte for byte. */

import { chacha20poly1305 } from '@noble/ciphers/chacha.js';
import { blake2b } from '@noble/hashes/blake2.js';
import { concatBytes, randomBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { getPublicKey, secretFromSeed } from '@scure/sr25519';
import { toHex } from 'polkadot-api/utils';
import { u64 } from 'scale-ts';

import { CHUNK_SIZE_BYTES, INLINE_MAX_BYTES, NONCE_BYTES, TICKET_BYTES } from './constants';
import { multiSignatureCodec, multiSignerCodec, poolEntryCodec } from './schemas';
import { type HopSigner, type HopSubmitParams } from './types';

type TicketKeys = { encryptionKey: Uint8Array; recipient: Uint8Array };

function hash256(data: Uint8Array, key?: Uint8Array): Uint8Array {
  return blake2b(data, { dkLen: 32, key });
}

function createTicket(): Uint8Array {
  return randomBytes(TICKET_BYTES);
}

/** Whoever holds the ticket can fetch the file and read it. */
function deriveTicketKeys(ticket: Uint8Array): TicketKeys {
  return {
    encryptionKey: hash256(utf8ToBytes('encryption'), ticket),
    recipient: getPublicKey(secretFromSeed(hash256(utf8ToBytes('signer'), ticket))),
  };
}

function encrypt(plaintext: Uint8Array, key: Uint8Array, nonce: Uint8Array = randomBytes(NONCE_BYTES)): Uint8Array {
  return concatBytes(nonce, chacha20poly1305(key, nonce).encrypt(plaintext));
}

function submitPayload(encrypted: Uint8Array, timestamp: number): Uint8Array {
  return hash256(concatBytes(utf8ToBytes('hop-submit-v1:'), hash256(encrypted), u64.enc(BigInt(timestamp))));
}

function submitParams(encrypted: Uint8Array, recipient: Uint8Array, signer: HopSigner, timestamp: number): HopSubmitParams {
  return [
    toHex(encrypted),
    [toHex(multiSignerCodec.enc({ tag: 'Sr25519', value: recipient }))],
    toHex(multiSignatureCodec.enc({ tag: 'Sr25519', value: signer.sign(submitPayload(encrypted, timestamp)) })),
    toHex(multiSignerCodec.enc({ tag: 'Sr25519', value: signer.publicKey })),
    timestamp,
  ];
}

function inlineEntry(bytes: Uint8Array): Uint8Array {
  return poolEntryCodec.enc({ tag: 'V1', value: { tag: 'Inline', value: bytes } });
}

function chunkedEntry(totalSize: number, chunks: Uint8Array[]): Uint8Array {
  return poolEntryCodec.enc({ tag: 'V1', value: { tag: 'Chunked', value: { totalSize: BigInt(totalSize), chunks } } });
}

/** The pieces a file is stored in, or none when it fits in the first entry. */
function splitChunks(bytes: Uint8Array): Uint8Array[] {
  if (bytes.length <= INLINE_MAX_BYTES) return [];
  const chunks: Uint8Array[] = [];
  for (let start = 0; start < bytes.length; start += CHUNK_SIZE_BYTES) {
    chunks.push(bytes.subarray(start, start + CHUNK_SIZE_BYTES));
  }

  return chunks;
}

export const hopService = {
  hash256,
  createTicket,
  deriveTicketKeys,
  encrypt,
  submitPayload,
  submitParams,
  inlineEntry,
  chunkedEntry,
  splitChunks,
};
