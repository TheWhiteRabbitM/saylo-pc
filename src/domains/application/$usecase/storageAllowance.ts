import { encodeCoreStorageKey } from '@parity/truapi-host';

import { allowanceGateway } from '../allowance/gateway';
import { allowanceService } from '../allowance/service';
import { type StorageAllowanceOutcome } from '../allowance/types';
import { coreStorageRepository } from '../core-storage/repository';

import { coreStorageUseCase } from './coreStorage';

type Provider = Parameters<typeof allowanceGateway.requestStorageAllowance>[0];

/**
 * The keys the phone allowed to store files. Usually one; a slot the core has not cleaned up yet can add another,
 * so the caller checks on chain which one is still valid. Never log or persist them.
 */
async function readStorageKeys(readSlot = coreStorageUseCase.readSlot): Promise<Uint8Array[]> {
  // The slot is keyed by a session id only the core knows, so it is found by the key's variant byte.
  const variant = encodeCoreStorageKey({ tag: 'AllowanceKeys', value: { sessionId: '' } }).slice(0, 1);
  const keys: Uint8Array[] = [];
  for (const slotKey of await coreStorageRepository.listKeys(variant)) {
    const slot = await readSlot(slotKey);
    const key = slot && allowanceService.findStorageKey(slot);
    if (key) keys.push(key);
  }

  return keys;
}

let pendingRequest: Nullable<Promise<StorageAllowanceOutcome>> = null;

/**
 * Asks the phone for permission to store files. Every approval uses up one of the phone's limited claims, so callers
 * share the request that is still waiting instead of opening a second one.
 */
function requestStorageAllowance(
  provider: Provider,
  request = allowanceGateway.requestStorageAllowance,
): Promise<StorageAllowanceOutcome> {
  pendingRequest ??= request(provider).finally(() => {
    pendingRequest = null;
  });

  return pendingRequest;
}

export const storageAllowanceUseCase = { readStorageKeys, requestStorageAllowance };
