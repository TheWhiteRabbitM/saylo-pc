import { type WireProvider, VersionedHostRequestResourceAllocationRequest } from '@parity/truapi';
import { RESOURCE_ALLOCATION_REQUEST } from '@parity/truapi/wire-table';

import { coreWireGateway } from '../core-wire/gateway';

import { allocationResponseCodec } from './schemas';
import { type StorageAllowanceOutcome } from './types';

/** Asks the paired phone to let this computer store files. The core keeps the key it receives in its own slot. */
async function requestStorageAllowance(provider: WireProvider): Promise<StorageAllowanceOutcome> {
  const request = VersionedHostRequestResourceAllocationRequest.enc({
    tag: 'V1',
    value: { resources: [{ tag: 'BulletinAllowance' }] },
  });
  const result = allocationResponseCodec.dec(await coreWireGateway.callCore(provider, RESOURCE_ALLOCATION_REQUEST, request));
  if (!result.success) throw new Error('[allowance] the phone did not answer the storage request');

  switch (result.value.value.outcomes[0]) {
    case 'Allocated':
      return 'allocated';
    case 'Rejected':
      return 'declined';
    default:
      return 'unavailable';
  }
}

export const allowanceGateway = { requestStorageAllowance };
