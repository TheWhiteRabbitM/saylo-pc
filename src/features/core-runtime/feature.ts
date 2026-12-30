import { getOperatingSystem, isElectron } from '@/shared/env';
import { createFeature } from '@/shared/feature';
import { type Environment } from '@/domains/application';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';

import { HOST_NAME } from './constants';
import { createHostCallbacks } from './createHostCallbacks';

export const coreRuntimeFeature = createFeature({ name: 'application/core-runtime' });

/**
 * Boots the pairing core. Called once from the app bootstrap.
 *
 * Not from a component: the route loaders wait for the core's first session report before they let the app render, so a
 * core started by something those loaders keep from mounting would never report.
 */
export function bootstrapCoreRuntime(environment: Environment): void {
  void resolvePlatform()
    .then(platform =>
      truapiRuntimeUseCase.start(createHostCallbacks(truapiRuntimeUseCase.publishAuthState), {
        host: { name: HOST_NAME, version: process.env['VERSION'], platform: isElectron() ? 'Desktop' : 'Web' },
        platform,
        stack: { ...environment.stack, allowsReservedValues: true },
        // The scheme SayLo for Android reads in a pairing code.
        pairing: { deeplinkScheme: 'polkadotapp' },
      }),
    )
    .catch((error: unknown) => console.error('[core] failed to start', error));
}

async function resolvePlatform(): Promise<{ type?: string; version?: string }> {
  try {
    const metadata = await window.App?.getHostMetadata();
    if (metadata) return { type: metadata.platformType, version: metadata.platformVersion };
  } catch (error) {
    console.warn('[core] could not read the system version', error);
  }

  return { type: getOperatingSystem() };
}
