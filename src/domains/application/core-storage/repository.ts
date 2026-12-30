import { fromHex, toHex } from 'polkadot-api/utils';

import { database } from '@/shared/database';

// The pairing core's own slots: the session, this device's keys and the chat key. The values are encrypted before they
// get here (see `$usecase/coreStorage.ts`).

async function readSlot(encodedKey: Uint8Array): Promise<Uint8Array | undefined> {
  const row = await database.coreStorage.get(toHex(encodedKey));

  return row?.encrypted;
}

async function writeSlot(encodedKey: Uint8Array, encrypted: Uint8Array): Promise<void> {
  await database.coreStorage.put({ key: toHex(encodedKey), encrypted });
}

async function clearSlot(encodedKey: Uint8Array): Promise<void> {
  await database.coreStorage.delete(toHex(encodedKey));
}

/** The encoded keys that begin with `prefix`. */
async function listKeys(prefix: Uint8Array): Promise<Uint8Array[]> {
  const keys = await database.coreStorage.where('key').startsWith(toHex(prefix)).primaryKeys();

  return keys.map(key => fromHex(key));
}

export const coreStorageRepository = { listKeys, readSlot, writeSlot, clearSlot };
