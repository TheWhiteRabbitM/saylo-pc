import {
  VersionedHostRequestResourceAllocationError,
  VersionedHostRequestResourceAllocationResponse,
  scale,
} from '@parity/truapi';
import { Bytes, Enum, Struct, Vector, _void, str } from 'scale-ts';

export const allocationResponseCodec = scale.Result(
  VersionedHostRequestResourceAllocationResponse,
  scale.CallError(VersionedHostRequestResourceAllocationError),
);

/** What the core keeps in its `AllowanceKeys` slot: `StoredAllowanceEntry` in `truapi/src/runtime/allowances.rs`. */
export const storedAllowancesCodec = Vector(
  Struct({
    productId: str,
    resource: Enum({ Bulletin: _void, StatementStore: _void }),
    slotAccountKey: Bytes(),
  }),
);
