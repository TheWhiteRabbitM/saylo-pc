// The closed set of locales shipped under ./locales. Narrow rather than `string` so a
// value that has no locale file is a type error instead of a failed dynamic import.
export type Locale = 'en' | 'es' | 'fr' | 'de' | 'it';

export type SupportedLocale = {
  id: Locale;
  nativeName: string;
};

export type TranslationMessages = Record<string, unknown>;

export type FlatMessages = Record<string, string>;
