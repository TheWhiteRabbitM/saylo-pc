import { type Locale, type SupportedLocale } from './types';

export const DEFAULT_LOCALE: Locale = 'en';

// `nativeName` is the endonym and is never translated; the English display name is
// a translated string keyed `feature.languageSettings.locale.<id>`.
export const SUPPORTED_LOCALES: SupportedLocale[] = [
  { id: 'en', nativeName: 'English' },
  { id: 'es', nativeName: 'Español' },
  { id: 'fr', nativeName: 'Français' },
  { id: 'de', nativeName: 'Deutsch' },
  { id: 'it', nativeName: 'Italiano' },
];

export const LOCALE_IDS: Locale[] = SUPPORTED_LOCALES.map(locale => locale.id);
