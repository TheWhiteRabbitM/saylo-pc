import { Sidebar } from '@/shared/components';
import { createFeature } from '@/shared/feature';
import { InfoIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';

import { settingsAccountNavSlot } from './slots';

export const settingsFeature = createFeature({
  name: 'application/settings',
});

settingsFeature.inject(settingsAccountNavSlot, {
  order: 10,
  render: () => {
    const { t } = useTranslation();

    return (
      <Sidebar.Item icon={<InfoIcon />} to="/settings/about">
        {t('feature.settings.about.title')}
      </Sidebar.Item>
    );
  },
});
