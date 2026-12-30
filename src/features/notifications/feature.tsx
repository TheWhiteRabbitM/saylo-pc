import { Sidebar } from '@/shared/components';
import { createFeature } from '@/shared/feature';
import { BellIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { settingsPreferencesNavSlot } from '@/features/settings';

export const notificationsFeature = createFeature({
  name: 'application/notifications',
});

notificationsFeature.inject(settingsPreferencesNavSlot, {
  order: 2,
  render: () => {
    const { t } = useTranslation();

    return (
      <Sidebar.Item icon={<BellIcon />} to="/settings/notifications">
        {t('feature.notifications.title')}
      </Sidebar.Item>
    );
  },
});
