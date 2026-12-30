import 'fake-indexeddb/auto';

import { afterEach, describe, expect, it } from 'vitest';

import { database } from '@/shared/database';

import { coreStorageUseCase } from './coreStorage';

const KEY = new Uint8Array([1, 2]);
const SECRET = new Uint8Array([9, 8, 7]);
const flip = (value: Uint8Array) => Promise.resolve(value.map(byte => byte ^ 0xff));
const secrets = { encrypt: flip, decrypt: flip };

describe('coreStorageUseCase', () => {
  afterEach(() => database.coreStorage.clear());

  it('stores only the encrypted value and reads it back', async () => {
    await coreStorageUseCase.writeSlot(KEY, SECRET, secrets);

    const [row] = await database.coreStorage.toArray();
    expect(row?.encrypted).toEqual(await flip(SECRET));
    expect(await coreStorageUseCase.readSlot(KEY, secrets)).toEqual(SECRET);
  });

  it('writes nothing when the system cannot encrypt', async () => {
    const encrypt = () => Promise.reject(new Error('no key store'));

    await expect(coreStorageUseCase.writeSlot(KEY, SECRET, { ...secrets, encrypt })).rejects.toThrow('no key store');
    expect(await database.coreStorage.count()).toBe(0);
  });

  it('drops a slot that cannot be decrypted', async () => {
    await coreStorageUseCase.writeSlot(KEY, SECRET, secrets);
    const decrypt = () => Promise.reject(new Error('wrong user'));

    expect(await coreStorageUseCase.readSlot(KEY, { ...secrets, decrypt })).toBeUndefined();
    expect(await database.coreStorage.count()).toBe(0);
  });
});
