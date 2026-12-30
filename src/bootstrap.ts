import { registerFeatures } from '@/shared/feature';
import { environmentService } from '@/domains/application';
import { initChainConnectionLifecycle } from '@/domains/network';
import { deviceSyncUseCase } from '@/aggregates/p2p-chat';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';
import { appShellFeature } from '@/features/app-shell';
import { callFeature } from '@/features/call';
import { chatFeature } from '@/features/chat';
import { bootstrapCoreRuntime, coreRuntimeFeature } from '@/features/core-runtime';
import { languageSettingsFeature } from '@/features/language-settings';
import { notificationsFeature } from '@/features/notifications';
import { onboardingFeature } from '@/features/onboarding';
import { settingsFeature } from '@/features/settings';
import { userManagerFeature } from '@/features/user-manager';

// Re-mounting <App/> must not start a second device-sync run or a second pairing core.
let bootstrapped = false;

export function bootstrap(): void {
  if (bootstrapped) return;
  bootstrapped = true;

  initChainConnectionLifecycle();
  // Both watches live as long as the renderer.
  deviceSyncUseCase.watchSession();
  truapiRuntimeUseCase.watchSessionTeardown();

  registerFeatures([
    appShellFeature,
    chatFeature,
    callFeature,
    settingsFeature,
    userManagerFeature,
    languageSettingsFeature,
    notificationsFeature,
    onboardingFeature,
    coreRuntimeFeature,
  ]);

  bootstrapCoreRuntime(environmentService.getActive());
}
