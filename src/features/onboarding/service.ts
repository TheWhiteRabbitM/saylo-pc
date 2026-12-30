import { type AuthState } from '@parity/truapi-host';

import { type OnboardingConnectionState, type PairingCardState } from './types';

function pairingCardState(
  connectionState: OnboardingConnectionState,
  authState: Nullable<AuthState>,
  hasRequestFailed = false,
): PairingCardState {
  if (connectionState !== 'pairing') return { kind: 'connection', state: connectionState };

  switch (authState?.tag) {
    case 'Pairing':
      return { kind: 'qr', deeplink: authState.value.deeplink };
    case 'Authenticating':
      return { kind: 'authenticating' };
    case 'LoginFailed':
      return {
        kind: 'error',
        error: authState.value.kind === 'NoFreeAllowanceSlots' ? 'noFreeSlots' : 'generic',
        reason: authState.value.reason,
      };
    default:
      return hasRequestFailed ? { kind: 'error', error: 'generic', reason: '' } : { kind: 'loading' };
  }
}

// `Disconnected` is not gated: a signed-out user sees the pairing screen at once.
// The core emits `Authenticating` only after a wallet accepted, so without a QR on this screen it means a restore.
function isBootReconnecting(
  connectionState: OnboardingConnectionState,
  authState: Nullable<AuthState>,
  sawPairing: boolean,
): boolean {
  return connectionState === 'pairing' && !sawPairing && (!authState || authState.tag === 'Authenticating');
}

export const onboardingService = { pairingCardState, isBootReconnecting };
