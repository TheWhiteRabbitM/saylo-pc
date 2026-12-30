import { type UserConfirmationReview } from '@parity/truapi-host';

import { HOST_AUTH_PRODUCT_ID } from '../core-auth/constants';

import { storedAllowancesCodec } from './schemas';

const SLOT_ACCOUNT_KEY_BYTES = 64;

/** This app's own storage key in one stored slot, or `null` when the slot has none or reads differently than expected. */
function findStorageKey(slot: Uint8Array): Uint8Array | null {
  try {
    const entries = storedAllowancesCodec.dec(slot);
    if (storedAllowancesCodec.enc(entries).length !== slot.length) return null;
    const own = entries.find(entry => entry.productId === HOST_AUTH_PRODUCT_ID && entry.resource.tag === 'Bulletin');

    return own?.slotAccountKey.length === SLOT_ACCOUNT_KEY_BYTES ? own.slotAccountKey : null;
  } catch {
    return null;
  }
}

/** The one review this app passes on to the phone, where the user decides: its own request to store files. */
function isOwnStorageRequest(review: UserConfirmationReview): boolean {
  if (review.tag !== 'ResourceAllocation') return false;
  const { callingProductId, resources } = review.value;

  return callingProductId === HOST_AUTH_PRODUCT_ID && resources.length === 1 && resources[0]?.tag === 'BulletinAllowance';
}

export const allowanceService = { findStorageKey, isOwnStorageRequest };
