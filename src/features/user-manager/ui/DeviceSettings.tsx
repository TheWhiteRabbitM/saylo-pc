import { useState } from 'react';

import { AlertDialog, Button, SettingsList, SettingsSection, SurfaceHeader } from '@/shared/components';
import { LogOutIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { truapiRuntimeUseCase, useTruapiUsername } from '@/aggregates/truapi-runtime';

export const DeviceSettings = () => {
  const { t } = useTranslation();
  const username = useTruapiUsername();
  const [isConfirming, setConfirming] = useState(false);

  const handleUnpair = () => {
    // The core drops the session whether or not the phone could be told, and the Connected → Disconnected transition
    // wipes this computer's data.
    truapiRuntimeUseCase.disconnectSession().catch((error: unknown) => {
      console.error('[sso] unpair failed', error);
    });
  };

  return (
    <SettingsList title={t('feature.userManager.device.title')} description={t('feature.userManager.device.subtitle')}>
      <div className="flex flex-col gap-6">
        {username ? (
          <SettingsSection title={t('feature.userManager.device.account')}>
            <p className="text-base text-chrome-text">{username}</p>
          </SettingsSection>
        ) : null}
        <SettingsSection title={t('feature.userManager.device.keysTitle')}>
          <p className="text-base text-chrome-muted">{t('feature.userManager.device.keys')}</p>
        </SettingsSection>
        <div>
          <Button
            variant="danger"
            icon={<LogOutIcon />}
            data-testid={TEST_IDS.userLogoutButton}
            onClick={() => setConfirming(true)}
          >
            {t('feature.userManager.unpair.action')}
          </Button>
        </div>
      </div>
      <AlertDialog.Root open={isConfirming} onOpenChange={setConfirming}>
        <AlertDialog.Content>
          <SurfaceHeader.Root>
            <AlertDialog.Title>{t('feature.userManager.unpair.confirmTitle')}</AlertDialog.Title>
            <AlertDialog.Description>{t('feature.userManager.unpair.confirmBody')}</AlertDialog.Description>
          </SurfaceHeader.Root>
          <AlertDialog.Footer>
            <AlertDialog.Cancel>{t('common.action.cancel')}</AlertDialog.Cancel>
            <AlertDialog.Action variant="danger" data-testid={TEST_IDS.userLogoutConfirmButton} onClick={handleUnpair}>
              {t('feature.userManager.unpair.action')}
            </AlertDialog.Action>
          </AlertDialog.Footer>
        </AlertDialog.Content>
      </AlertDialog.Root>
    </SettingsList>
  );
};
