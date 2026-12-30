import { chacha20poly1305 } from '@noble/ciphers/chacha.js';
import { deriveSlotAccountPublicKey, ensureSubstrateSlotSr25519Ready } from '@novasamatech/statement-store';
import { substrateSlotSecretFromSeedBytes } from '@novasamatech/substrate-slot-sr25519-wasm';
import { fromHex, toHex } from 'polkadot-api/utils';
import { beforeAll, describe, expect, it } from 'vitest';

import { CHUNK_SIZE_BYTES, INLINE_MAX_BYTES } from './constants';
import { hopService } from './service';

const TICKET = Uint8Array.from({ length: 32 }, (_, i) => i);

beforeAll(ensureSubstrateSlotSr25519Ready);

describe('deriveTicketKeys', () => {
  it('matches keyed blake2b-256 computed independently', () => {
    expect(toHex(hopService.deriveTicketKeys(TICKET).encryptionKey)).toBe(
      '0x780d195b37b816da293d2296d160a8e0afcb428f8054fa22c01d3960e14c82f1',
    );
  });

  it('names the recipient that schnorrkel derives from the same seed', () => {
    const seed = fromHex('0xb700eba5c9ac529b2ecd32d2c9583976f728a6b12177a305feaebad9362f7b98');

    expect(hopService.deriveTicketKeys(TICKET).recipient).toEqual(
      deriveSlotAccountPublicKey(substrateSlotSecretFromSeedBytes(seed)),
    );
  });

  it('makes a new 32-byte ticket every time', () => {
    const [a, b] = [hopService.createTicket(), hopService.createTicket()];

    expect(a).toHaveLength(32);
    expect(a).not.toEqual(b);
  });
});

describe('encrypt', () => {
  it('lays out nonce, ciphertext and tag as the phone does', () => {
    // RFC 8439 § 2.8.2 without its additional data, the vector of the phone's `ChaCha20Poly1305Test`.
    const key = fromHex('0x808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f');
    const nonce = fromHex('0x070000004041424344454647');
    const plaintext = new TextEncoder().encode(
      "Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.",
    );

    expect(toHex(hopService.encrypt(plaintext, key, nonce))).toBe(
      '0x070000004041424344454647' +
        'd31a8d34648e60db7b86afbc53ef7ec2a4aded51296e08fea9e2b5a736ee62d6' +
        '3dbea45e8ca9671282fafb69da92728b1a71de0a9e060b2905d6a5b67ecd3b36' +
        '92ddbd7f2d778b8c9803aee328091b58fab324e4fad675945585808b4831d7bc' +
        '3ff4def08e4b7a9de576d26586cec64b6116' +
        '6a23a4681fd59456aea1d29f82477216',
    );
  });

  it('never repeats a nonce by itself', () => {
    const { encryptionKey } = hopService.deriveTicketKeys(TICKET);
    const a = new Uint8Array(hopService.encrypt(TICKET, encryptionKey));
    const b = hopService.encrypt(TICKET, encryptionKey);

    expect(a.slice(0, 12)).not.toEqual(b.slice(0, 12));
    const opened = chacha20poly1305(encryptionKey, a.slice(0, 12)).decrypt(a.slice(12));
    expect(toHex(opened)).toBe(toHex(TICKET));
  });
});

describe('submit request', () => {
  const encrypted = fromHex('0xaabbcc');
  const timestamp = 1_700_000_000_123;

  it('signs the payload computed independently', () => {
    expect(toHex(hopService.submitPayload(encrypted, timestamp))).toBe(
      '0x6fc4502cb6fde7a5a093cd57ae0884b23bbb28e3fd505275dab730a27241a0ee',
    );
  });

  it('puts the parameters in the order and encoding of `HopSubmitRequest`', () => {
    const signer = { publicKey: new Uint8Array(32).fill(2), sign: () => new Uint8Array(64).fill(3) };

    expect(hopService.submitParams(encrypted, new Uint8Array(32).fill(1), signer, timestamp)).toEqual([
      '0xaabbcc',
      [`0x01${'01'.repeat(32)}`],
      `0x01${'03'.repeat(64)}`,
      `0x01${'02'.repeat(32)}`,
      timestamp,
    ]);
  });
});

describe('pool entry', () => {
  it('encodes a small file to the frozen vector of the phone', () => {
    expect(toHex(hopService.inlineEntry(fromHex('0x080caabbcc080102')))).toBe('0x000020080caabbcc080102');
  });

  it('encodes a file in pieces as its size and their hashes', () => {
    const hashes = [new Uint8Array(32).fill(0xaa), new Uint8Array(32).fill(0xbb)];

    expect(toHex(hopService.chunkedEntry(2_500_000, hashes))).toBe(
      `0x0001a02526000000000008${'80'}${'aa'.repeat(32)}${'80'}${'bb'.repeat(32)}`,
    );
  });

  it('splits only what does not fit in one entry', () => {
    expect(hopService.splitChunks(new Uint8Array(INLINE_MAX_BYTES))).toEqual([]);
    expect(hopService.splitChunks(new Uint8Array(INLINE_MAX_BYTES + 1)).map(chunk => chunk.length)).toEqual([
      INLINE_MAX_BYTES + 1,
    ]);
    expect(hopService.splitChunks(new Uint8Array(2 * CHUNK_SIZE_BYTES + 5)).map(chunk => chunk.length)).toEqual([
      CHUNK_SIZE_BYTES,
      CHUNK_SIZE_BYTES,
      5,
    ]);
  });
});
