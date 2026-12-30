import { useEffect, useState } from 'react';
import { type Observable, defer, distinctUntilChanged, fromEvent, map, merge, startWith } from 'rxjs';

import { DEFAULT_LOCALE, LOCALE_IDS } from './constants';
import { type Locale } from './types';

const LOCALE_STORAGE_KEY = 'saylo_locale';
const LOCALE_CHANGE_EVENT = 'saylo-locale-change';

function isSupportedLocale(value: string | null): value is Locale {
  return value !== null && LOCALE_IDS.some(id => id === value);
}

/** The computer's language when the app speaks it, English otherwise. */
function systemLocale(): Locale {
  const [language = null] = navigator.language.split('-');

  return isSupportedLocale(language) ? language : DEFAULT_LOCALE;
}

export function readLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);

    return isSupportedLocale(saved) ? saved : systemLocale();
  } catch {
    return systemLocale();
  }
}

export function saveLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Storage unavailable. localStorage is the only source of truth, so the selection
    // does not take effect and the radio snaps back.
  }
  window.dispatchEvent(new CustomEvent(LOCALE_CHANGE_EVENT));
}

/** The selected locale, now and on every change — the non-React twin of `useLocalePreference`. */
export function watchLocale(): Observable<Locale> {
  return defer(() =>
    merge(fromEvent(window, LOCALE_CHANGE_EVENT), fromEvent(window, 'storage')).pipe(
      map(() => readLocale()),
      startWith(readLocale()),
      distinctUntilChanged(),
    ),
  );
}

export const useLocalePreference = (): Locale => {
  const [locale, setLocale] = useState<Locale>(readLocale);

  useEffect(() => {
    const subscription = watchLocale().subscribe(setLocale);

    return () => subscription.unsubscribe();
  }, []);

  return locale;
};
