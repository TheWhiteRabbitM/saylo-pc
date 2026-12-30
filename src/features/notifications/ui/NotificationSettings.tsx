import { List, SettingsList, Switch } from '@/shared/components';
import { useTranslation } from '@/shared/translation';
import { useNotificationPreferences, useSetNotificationPreferences } from '@/domains/chat';

export const NotificationSettings = () => {
  const { t } = useTranslation();
  const { data: preferences } = useNotificationPreferences();
  const { run: setPreferences } = useSetNotificationPreferences();

  return (
    <SettingsList title={t('feature.notifications.title')} description={t('feature.notifications.subtitle')}>
      <List.Root>
        <List.Item
          action={
            <Switch
              checked={preferences.enabled}
              label={t('feature.notifications.enabled')}
              onCheckedChange={enabled => setPreferences({ ...preferences, enabled })}
            />
          }
        >
          <List.Label>{t('feature.notifications.enabled')}</List.Label>
          <List.Description>{t('feature.notifications.enabledHint')}</List.Description>
        </List.Item>
        <List.Item
          action={
            <Switch
              checked={preferences.showsText}
              disabled={!preferences.enabled}
              label={t('feature.notifications.showsText')}
              onCheckedChange={showsText => setPreferences({ ...preferences, showsText })}
            />
          }
        >
          <List.Label>{t('feature.notifications.showsText')}</List.Label>
          <List.Description>{t('feature.notifications.showsTextHint')}</List.Description>
        </List.Item>
      </List.Root>
    </SettingsList>
  );
};
