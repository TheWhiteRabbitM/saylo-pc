import 'fake-indexeddb/auto';

import { type WireProvider } from '@parity/truapi';
import { encodeCoreStorageKey } from '@parity/truapi-host';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { database } from '@/shared/database';
import { storedAllowancesCodec } from '../allowance/schemas';
import { type StorageAllowanceOutcome } from '../allowance/types';
import { coreStorageRepository } from '../core-storage/repository';

import { storageAllowanceUseCase } from './storageAllowance';

const KEY = new Uint8Array(64).fill(4);
const provider: WireProvider = { postMessage: () => {}, subscribe: () => () => {}, dispose: () => {} };
const readSlot = (slotKey: Uint8Array) => coreStorageRepository.readSlot(slotKey);

afterEach(() => database.coreStorage.clear());

describe('storageAllowanceUseCase.readStorageKeys', () => {
  it('finds the key without knowing the session, and looks in no other slot', async () => {
    const slot = storedAllowancesCodec.enc([
      { productId: 'saylo-desktop.dot', resource: { tag: 'Bulletin', value: undefined }, slotAccountKey: KEY },
    ]);
    await coreStorageRepository.writeSlot(encodeCoreStorageKey({ tag: 'AllowanceKeys', value: { sessionId: 'ab' } }), slot);
    await coreStorageRepository.writeSlot(encodeCoreStorageKey({ tag: 'AuthSession' }), slot);
    const read = vi.fn(readSlot);

    await expect(storageAllowanceUseCase.readStorageKeys(read)).resolves.toEqual([KEY]);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('finds nothing before the phone allowed it', async () => {
    await expect(storageAllowanceUseCase.readStorageKeys(readSlot)).resolves.toEqual([]);
  });
});

describe('storageAllowanceUseCase.requestStorageAllowance', () => {
  it('shares the request the phone has not answered yet, then opens a new one', async () => {
    const answers: ((outcome: StorageAllowanceOutcome) => void)[] = [];
    const request = vi.fn(() => new Promise<StorageAllowanceOutcome>(resolve => answers.push(resolve)));

    const first = storageAllowanceUseCase.requestStorageAllowance(provider, request);
    const second = storageAllowanceUseCase.requestStorageAllowance(provider, request);
    answers[0]?.('declined');

    await expect(Promise.all([first, second])).resolves.toEqual(['declined', 'declined']);
    expect(request).toHaveBeenCalledTimes(1);

    const third = storageAllowanceUseCase.requestStorageAllowance(provider, request);
    answers[1]?.('allocated');
    await expect(third).resolves.toBe('allocated');
  });
});
