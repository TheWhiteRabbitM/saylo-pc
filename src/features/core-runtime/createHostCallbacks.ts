import { type AuthState, type RequiredHostCallbacks, encodeCoreStorageKey } from '@parity/truapi-host';

import { createStubHostCallbacks } from '@/shared/truapi';
import { allowanceService, coreStorageUseCase } from '@/domains/application';

import { createChainCallbacks } from './chainCallbacks';

/**
 * What the pairing core may ask of this app: its own storage, the four bundled chains, where to report the session,
 * and passing this app's own request to store files on to the phone.
 * Every other request (products, payments, signing prompts, permissions) stays with the stubs, which refuse it.
 */
export function createHostCallbacks(onAuthState: (state: AuthState) => void): RequiredHostCallbacks {
  const stubs = createStubHostCallbacks();

  return {
    ...stubs,
    ...createChainCallbacks(),
    coreStorage: {
      readCoreStorage: key => coreStorageUseCase.readSlot(encodeCoreStorageKey(key)),
      writeCoreStorage: (key, value) => coreStorageUseCase.writeSlot(encodeCoreStorageKey(key), value),
      clearCoreStorage: key => coreStorageUseCase.clearSlot(encodeCoreStorageKey(key)),
    },
    userConfirmation: {
      ...stubs.userConfirmation,
      // The user asked for it by sending a photo and answers on the phone, so there is no second question here.
      confirmUserAction: review =>
        allowanceService.isOwnStorageRequest(review) ? Promise.resolve(true) : stubs.userConfirmation.confirmUserAction(review),
    },
    auth: { authStateChanged: onAuthState },
  };
}
