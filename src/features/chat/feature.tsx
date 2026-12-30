import { Sidebar } from '@/shared/components';
import { createFeature } from '@/shared/feature';
import { MessageCircleIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { settingsPreferencesNavSlot } from '@/features/settings';

export const chatFeature = createFeature({
  name: 'chat/implementation',
});

chatFeature.inject(settingsPreferencesNavSlot, {
  order: 1,
  render: () => {
    const { t } = useTranslation();

    return (
      <Sidebar.Item icon={<MessageCircleIcon />} to="/settings/chats">
        {t('feature.chat.settings.title')}
      </Sidebar.Item>
    );
  },
});
