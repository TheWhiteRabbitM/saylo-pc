import { Sidebar } from '@/shared/components';
import { createFeature } from '@/shared/feature';
import { SmartphoneIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { topBarTrailingSlot } from '@/features/app-shell';
import { settingsAccountNavSlot } from '@/features/settings';

import { UserButton } from './ui/UserButton';

export const userManagerFeature = createFeature({
  name: 'user/manager',
});

userManagerFeature.inject(topBarTrailingSlot, {
  order: 1,
  render: () => <UserButton />,
});

userManagerFeature.inject(settingsAccountNavSlot, {
  order: 0,
  render: () => {
    const { t } = useTranslation();

    return (
      <Sidebar.Item icon={<SmartphoneIcon />} to="/settings/device">
        {t('feature.userManager.device.title')}
      </Sidebar.Item>
    );
  },
});
