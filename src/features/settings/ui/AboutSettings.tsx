import { LogoIcon } from '@/shared/assets';
import { List, SettingsList, SettingsSection } from '@/shared/components';
import { isElectron } from '@/shared/env';
import { useTranslation } from '@/shared/translation';

const SOURCE_URLS = ['https://github.com/TheWhiteRabbitM/saylo-pc', 'https://github.com/paritytech/polkadot-desktop-community'];

export const AboutSettings = () => {
  const { t } = useTranslation();

  return (
    <SettingsList
      title={t('feature.settings.about.title')}
      description={t('feature.settings.about.version', { version: process.env['VERSION'] ?? '' })}
    >
      <div className="flex flex-col gap-6">
        <LogoIcon aria-hidden className="h-10 w-auto self-start text-chrome-text" />
        <SettingsSection title={t('feature.settings.about.privacyTitle')}>
          <p className="text-base text-chrome-muted">{t('feature.settings.about.privacy')}</p>
        </SettingsSection>
        <SettingsSection title={t('feature.settings.about.licenseTitle')}>
          <p className="text-base text-chrome-muted">{t('feature.settings.about.license')}</p>
          <ul className="text-base text-chrome-muted">
            {SOURCE_URLS.map(url => (
              <li key={url}>
                <a href={url} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">
                  {url}
                </a>
              </li>
            ))}
          </ul>
        </SettingsSection>
        {isElectron() ? (
          <List.Root>
            <List.Item onClick={() => void window.App.exportLogs()}>
              <List.Label>{t('common.action.downloadLogs')}</List.Label>
              <List.Description>{t('feature.settings.about.logsHint')}</List.Description>
            </List.Item>
          </List.Root>
        ) : null}
      </div>
    </SettingsList>
  );
};
