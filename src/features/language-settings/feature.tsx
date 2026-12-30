import { Sidebar } from '@/shared/components';
import { createFeature } from '@/shared/feature';
import { LanguagesIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { settingsPreferencesNavSlot } from '@/features/settings';

export const languageSettingsFeature = createFeature({
  name: 'settings/language',
});

languageSettingsFeature.inject(settingsPreferencesNavSlot, {
  order: 0,
  render: () => {
    const { t } = useTranslation();

    return (
      <Sidebar.Item icon={<LanguagesIcon />} to="/settings/language">
        {t('feature.languageSettings.title')}
      </Sidebar.Item>
    );
  },
});
