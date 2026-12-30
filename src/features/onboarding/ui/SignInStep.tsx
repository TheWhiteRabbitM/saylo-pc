import { LogoIcon } from '@/shared/assets';
import { ScanLineIcon, SettingsIcon, SmartphoneIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';

import { StepCopy } from './StepCopy';
import { StepRows } from './StepRows';

export const SignInStep = () => {
  const { t } = useTranslation();

  return (
    <StepCopy
      title={t('feature.onboarding.signIn.title')}
      description={t('feature.onboarding.signIn.description')}
      lead={<LogoIcon aria-hidden className="mb-2 h-10 w-auto self-start text-chrome-text" />}
    >
      <StepRows
        rows={[
          { icon: <SmartphoneIcon />, label: t('feature.onboarding.signIn.openApp') },
          { icon: <SettingsIcon />, label: t('feature.onboarding.signIn.openLinkedDevices') },
          {
            icon: <ScanLineIcon />,
            label: t('feature.onboarding.signIn.scan'),
            description: t('feature.onboarding.signIn.scanHint'),
          },
        ]}
      />
      <p className="text-sm text-chrome-subtle">{t('feature.onboarding.signIn.privacy')}</p>
    </StepCopy>
  );
};
