export type PeopleChainStatus = 'offline' | 'reconnecting' | 'online';

export type OnboardingConnectionState = 'offline' | 'reaching' | 'restored' | 'accountSetup' | 'pairing';

type PairingErrorKind = 'noFreeSlots' | 'generic';

export type PairingCardState =
  | { kind: 'loading' }
  | { kind: 'qr'; deeplink: string }
  | { kind: 'authenticating' }
  | { kind: 'error'; error: PairingErrorKind; reason: string }
  | { kind: 'connection'; state: Exclude<OnboardingConnectionState, 'pairing'> };
