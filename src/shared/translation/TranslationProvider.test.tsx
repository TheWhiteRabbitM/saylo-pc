// @vitest-environment happy-dom
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TranslationProvider } from './TranslationProvider';
import { useTranslation } from './useTranslation';

// Every shipped catalog has the full key set, so none of them can exercise the English
// underlay. The partial catalog is simulated here.
vi.mock('./locales/de.json', () => ({
  default: { feature: { languageSettings: { title: 'Sprache' } } },
}));

const Probe = () => {
  const { t, locale } = useTranslation();

  return (
    <>
      <span data-testid="text">{t('feature.settings.title')}</span>
      <span data-testid="locale">{locale}</span>
    </>
  );
};

// The provider writes to the shared document element, and happy-dom keeps it between cases.
afterEach(() => {
  document.documentElement.removeAttribute('lang');
});

describe('TranslationProvider', () => {
  it('renders English when no locale is requested', () => {
    render(
      <TranslationProvider>
        <Probe />
      </TranslationProvider>,
    );

    expect(screen.getByTestId('text')).toHaveTextContent('Settings');
  });

  // The only coverage of the English underlay in withEnglishFallback. `de` is mocked above to a
  // catalog holding one key, standing in for any catalog that lags behind en.json.
  it('falls back to English for a key the catalog is missing', async () => {
    render(
      <TranslationProvider locale="de">
        <Probe />
      </TranslationProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('locale')).toHaveTextContent('de'));

    // The whole point: an untranslated key renders English, never the raw message id.
    expect(screen.getByTestId('text')).toHaveTextContent('Settings');
    expect(screen.getByTestId('text')).not.toHaveTextContent('feature.settings.title');
  });

  it('renders the translated catalog for a locale that has one', async () => {
    render(
      <TranslationProvider locale="es">
        <Probe />
      </TranslationProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('text')).toHaveTextContent('Ajustes'));
  });

  it('never renders an empty tree while a catalog loads', () => {
    render(
      <TranslationProvider locale="it">
        <Probe />
      </TranslationProvider>,
    );

    // Synchronously, before the dynamic import resolves.
    expect(screen.getByTestId('text')).toHaveTextContent('Settings');
  });
});

describe('TranslationProvider document language', () => {
  it('follows the rendered locale', async () => {
    const { rerender } = render(
      <TranslationProvider>
        <Probe />
      </TranslationProvider>,
    );
    expect(document.documentElement.lang).toBe('en');

    rerender(
      <TranslationProvider locale="fr">
        <Probe />
      </TranslationProvider>,
    );

    await waitFor(() => expect(document.documentElement.lang).toBe('fr'));
  });
});
