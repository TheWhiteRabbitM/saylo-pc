import { concatBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { asProductId } from '@parity/truapi';
import { describe, expect, it } from 'vitest';

import { allowanceService } from './service';

const KEY = new Uint8Array(64).fill(4);
// parity-scale-codec: compact length, id, resource variant, compact(64) as two bytes, key.
const entry = (productId: string, resource: number, key = KEY) =>
  concatBytes(Uint8Array.of(productId.length << 2), utf8ToBytes(productId), Uint8Array.of(resource, 0x01, 0x01), key);
const slot = (...entries: Uint8Array[]) => concatBytes(Uint8Array.of(entries.length << 2), ...entries);

describe('findStorageKey', () => {
  it('finds the storage key of this app among the others', () => {
    const other = new Uint8Array(64).fill(9);
    const stored = slot(entry('other.dot', 0, other), entry('saylo-desktop.dot', 1, other), entry('saylo-desktop.dot', 0));

    expect(allowanceService.findStorageKey(stored)).toEqual(KEY);
  });

  it('finds nothing in a slot without one, or one it cannot read whole', () => {
    expect(allowanceService.findStorageKey(slot())).toBeNull();
    expect(allowanceService.findStorageKey(slot(entry('saylo-desktop.dot', 1)))).toBeNull();
    expect(allowanceService.findStorageKey(concatBytes(slot(entry('saylo-desktop.dot', 0)), Uint8Array.of(0)))).toBeNull();
    expect(allowanceService.findStorageKey(Uint8Array.of(0xff))).toBeNull();
  });
});

describe('isOwnStorageRequest', () => {
  const review = (productId: string, resources: { tag: 'BulletinAllowance' | 'StatementStoreAllowance' }[]) => ({
    tag: 'ResourceAllocation' as const,
    value: { callingProductId: asProductId(productId), resources },
  });

  it('accepts only the request of this app to store files', () => {
    const storage = { tag: 'BulletinAllowance' as const };

    expect(allowanceService.isOwnStorageRequest(review('saylo-desktop.dot', [storage]))).toBe(true);
    expect(allowanceService.isOwnStorageRequest(review('other.dot', [storage]))).toBe(false);
    expect(allowanceService.isOwnStorageRequest(review('saylo-desktop.dot', [storage, { tag: 'StatementStoreAllowance' }]))).toBe(
      false,
    );
    expect(allowanceService.isOwnStorageRequest(review('saylo-desktop.dot', [{ tag: 'StatementStoreAllowance' }]))).toBe(false);
  });
});
