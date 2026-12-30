import { type AuthState, type SessionUiInfo } from '@parity/truapi-host';

import { useRxState } from '@/shared/rxstate';
import { type AccountId, useConsumerIdentity } from '@/domains/network';

import { truapiRuntime } from './state/runtime';
import { truapiRuntimeUseCase } from './truapiRuntimeUseCase';

/**
 * The core's auth state, or `null` while the worker has not answered yet.
 *
 * Callers MUST treat `null` as "unknown", not "signed out" — rendering a signed-out
 * surface on `null` flashes onboarding at an already-paired user on every start.
 */
export function useTruapiAuthState(): AuthState | null {
  const [state] = useRxState(truapiRuntime);

  return state.authState;
}

/**
 * The connected session, or `null` when the core has not reported one.
 *
 * This is the app's single source of session truth — the host keeps no other.
 */
export function useTruapiSession(): SessionUiInfo | null {
  const [state] = useRxState(truapiRuntime);

  return state.authState?.tag === 'Connected' ? state.authState.value : null;
}

/** The signed-in user's account id, or `null` when no session is connected. */
export function useTruapiUserId(): AccountId | null {
  const [state] = useRxState(truapiRuntime);

  return truapiRuntimeUseCase.toUserId(state.authState);
}

/** The signed-in user's name as the chain publishes it, or `''` while it is unknown. */
export function useTruapiUsername(): string {
  const session = useTruapiSession();
  const { data: identity } = useConsumerIdentity(useTruapiUserId());

  return identity?.username ?? session?.fullUsername ?? session?.liteUsername ?? '';
}

/**
 * True while a full user logout is tearing down, until the renderer reloads.
 *
 * The authenticated shell renders a splash over itself on this, so the teardown's
 * intermediate signed-out renders and the onboarding redirect never flash.
 */
export function useLoggingOut(): boolean {
  const [state] = useRxState(truapiRuntime);

  return state.loggingOut;
}
