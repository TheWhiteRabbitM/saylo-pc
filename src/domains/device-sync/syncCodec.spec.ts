import { fromHex, toHex } from 'polkadot-api/utils';
import { describe, expect, it } from 'vitest';

import { SyncEntityCodec, SyncFileMessageCodec } from './schemas';

// Bytes from SayLo for Android's SyncScaleConformanceTest: both ends must read and write the same.
const CHAT = `00${'11'.repeat(32)}`;
const VECTORS: [string, string][] = [
  ['CoinsHandedOff', `0904${'22'.repeat(32)}0500000000000000fdff`],
  ['CoinageMessagesStatusUpdated', `0a14${CHAT}046100${CHAT}04620100${CHAT}046301019101${CHAT}046402${CHAT}04650302093d00`],
  ['ChatsSeenStateUpdated', `0c08${CHAT}0104700068e5cf8b01000000${CHAT}000104732a00000000000000`],
  ['ChatsBlocked', `0404${CHAT}01`],
  ['IncomingRequestsStatusUpdated', '0604047102'],
  ['OutgoingRequestsStatusUpdated', '0804047101'],
  ['ContactDevicesChanged', `0b04${CHAT}${'22'.repeat(32)}${'33'.repeat(32)}012a00000000000000`],
];

describe('SyncEntityCodec', () => {
  it.each(VECTORS)('round-trips %s in the phone bytes', (tag, hex) => {
    const entity = SyncEntityCodec.dec(fromHex(hex));

    expect(entity.tag).toBe(tag);
    expect(toHex(SyncEntityCodec.enc(entity))).toBe(`0x${hex}`);
  });
});

describe('SyncFileMessageCodec', () => {
  it('writes a header in the phone bytes', () => {
    const header = SyncFileMessageCodec.enc({
      tag: 'Header',
      value: { requestId: 7, fileIndex: 2, totalSize: 1_048_576n, fileHash: new Uint8Array(32).fill(0xab) },
    });

    expect(toHex(header)).toBe(`0x0107000000020000000000100000000000${'ab'.repeat(32)}`);
  });
});
