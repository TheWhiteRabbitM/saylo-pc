import { fromHex } from 'polkadot-api/utils';
import { type Observable, type Subscription, catchError, distinctUntilChanged, from, map, of, switchMap } from 'rxjs';

import { statementStoreAdapter } from '@/domains/application';
import {
  type DeviceSyncIdentity,
  type DeviceSyncWiringDeps,
  startDeviceSyncIfReady,
  startDeviceSyncOnIdentity,
} from '@/domains/device-sync';
import { consumerIdentityUseCase } from '@/domains/network';
import { truapiRuntime } from '@/aggregates/truapi-runtime';

import { sessionIdentityUseCase } from './sessionIdentityUseCase';

async function loadSessionIdentity(): Promise<DeviceSyncIdentity | null> {
  const [userIdentity, device] = await Promise.all([
    sessionIdentityUseCase.loadUserIdentity(),
    sessionIdentityUseCase.loadDeviceIdentity(),
  ]);
  if (!userIdentity || !device) return null;

  return { userIdentity, device };
}

function sessionIdentity$(): Observable<DeviceSyncIdentity | null> {
  return truapiRuntime.value$.pipe(
    map(({ authState }) => authState),
    distinctUntilChanged(),
    switchMap(authState => {
      if (authState?.tag !== 'Connected') return of(null);

      return from(loadSessionIdentity()).pipe(
        catchError((error: unknown) => {
          console.warn('[device-sync] session identity unavailable', error);

          return of(null);
        }),
      );
    }),
  );
}

async function resolveConsumerInfo(accountId: string): ReturnType<DeviceSyncWiringDeps['resolveConsumerInfo']> {
  const identity = await consumerIdentityUseCase.getIdentity(accountId);
  if (!identity?.chatKey) return null;

  return { chatKey: fromHex(identity.chatKey), username: identity.username };
}

/**
 * Runs device sync for the TrUAPI core session. Called once, from the app bootstrap.
 *
 * A session that reaches `Connected` with both the user and the device identity starts a run; a session that leaves
 * `Connected` stops it.
 */
function watchSession(startRun: (deps: DeviceSyncWiringDeps) => Promise<VoidFunction> = startDeviceSyncIfReady): Subscription {
  return startDeviceSyncOnIdentity({
    identity$: sessionIdentity$(),
    start: ({ userIdentity, device }, signal) => {
      if (signal.aborted) return Promise.resolve(() => {});

      return startRun({
        device,
        userIdentity,
        statementStore: statementStoreAdapter,
        resolveConsumerInfo,
        signal,
      });
    },
  });
}

export const deviceSyncUseCase = {
  watchSession,
};
