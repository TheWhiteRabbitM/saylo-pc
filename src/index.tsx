import './index.css';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from 'react-error-boundary';

import { ElectronSplashScreen, FallbackScreen, Toaster, WebSplashScreen } from '@/shared/components';
import { isElectron, isProductionBuild, reloadApp } from '@/shared/env';
import { silenceDebugConsole } from '@/shared/logger';
import { TranslationProvider, useLocalePreference } from '@/shared/translation';
import { delay } from '@/shared/utils';
// Eager import: registers the call window's `__callInit` MessagePort listener
// before the preload posts the port on did-finish-load (no-op in the main app).
import '@/features/call/runtime/callInitPort';

import { LoadingDelay, controlledLazy } from './DelayedSuspense';

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- module augmentation requires interface
  interface CSSProperties {
    appRegion?: 'drag' | 'no-drag';
    // Allow CSS custom properties (e.g. theme vars like --w-rjv-*) in inline styles.
    [customProperty: `--${string}`]: string | number | undefined;
  }
}

declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- declaration merging requires interface
  interface Window {
    __rendererConsoleLoggingInstalled?: boolean;
  }
}

const CLEAR_LOADING_TIMEOUT = 700;
const DIRTY_LOADING_TIMEOUT = 2000;

// SayLo has one theme, a dark one, in the main window and in the call window alike.
document.documentElement.classList.add('dark');
document.documentElement.style.colorScheme = 'dark';

const App = controlledLazy(() => import('./App').then(m => m.App));

const setupRendererConsoleLogging = () => {
  if (!isElectron() || !window.App?.logRendererConsole) return;
  if (window.__rendererConsoleLoggingInstalled) return;
  window.__rendererConsoleLoggingInstalled = true;

  const originalConsoleDebug = console.debug.bind(console);
  console.debug = (...values: unknown[]) => {
    originalConsoleDebug(...values);
    window.App.logRendererConsole('debug', values);
  };

  const originalConsoleInfo = console.info.bind(console);
  console.info = (...values: unknown[]) => {
    originalConsoleInfo(...values);
    window.App.logRendererConsole('info', values);
  };

  const originalConsoleWarn = console.warn.bind(console);
  console.warn = (...values: unknown[]) => {
    originalConsoleWarn(...values);
    window.App.logRendererConsole('warn', values);
  };

  const originalConsoleError = console.error.bind(console);
  console.error = (...values: unknown[]) => {
    // Mute polkadot-api's chain-follow unpin chatter: its chainHead unpin logs `console.error("unpin", err)`
    // whenever the server has already evicted the block we're trying to unpin (finalised / reorged) — benign,
    // but it floods the renderer console.
    if (values[0] === 'unpin' && values[1] instanceof Error && /Invalid block hash/i.test(values[1].message)) {
      return;
    }
    originalConsoleError(...values);
    window.App.logRendererConsole('error', values);
  };

  window.addEventListener('error', event => {
    window.App.logRendererConsole('error', [
      '[window:error]',
      event.message,
      event.filename,
      `line:${event.lineno}`,
      `column:${event.colno}`,
      event.error,
    ]);
  });

  window.addEventListener('unhandledrejection', event => {
    window.App.logRendererConsole('error', ['[window:unhandledrejection]', event.reason]);
  });
};

setupRendererConsoleLogging();

// Production builds mute `console.debug` app-wide — the verbose diagnostics level
// (WebRTC traces etc.). Modules keep using `console` as usual and don't gate
// logging themselves. Must run after setupRendererConsoleLogging so muted output
// doesn't reach the file logs either.
if (isProductionBuild()) {
  silenceDebugConsole();
}

/**
 * All this loading logic can be described like this:
 *
 * If App component loads before `CLEAR_LOADING_TIMEOUT` timeout it shows
 * immediately, else splash screen appears for at least DIRTY_LOADING_TIMEOUT.
 */
const Root = () => {
  const [renderSplashScreen, setRenderSplashScreen] = useState(false);
  const [appLoaded, setAppLoaded] = useState(false);

  useEffect(() => {
    setTimeout(() => {
      setRenderSplashScreen(true);
    }, CLEAR_LOADING_TIMEOUT);
  }, []);

  const loadingDelay = useMemo(() => {
    if (renderSplashScreen && !appLoaded) {
      return delay(DIRTY_LOADING_TIMEOUT);
    }

    return null;
  }, [renderSplashScreen, appLoaded]);

  const splashScreen = renderSplashScreen ? isElectron() ? <ElectronSplashScreen /> : <WebSplashScreen /> : null;

  const locale = useLocalePreference();

  return (
    <TranslationProvider locale={locale}>
      <ErrorBoundary
        FallbackComponent={FallbackScreen}
        onError={(error, errorInfo) => {
          const message = error ? error.toString() : '';
          console.error(message);
          console.error(errorInfo.componentStack);
          if (message.includes('Failed to fetch dynamically imported module')) {
            reloadApp();
          }
        }}
      >
        <Suspense fallback={splashScreen}>
          <App onReady={() => setAppLoaded(true)} />
          {loadingDelay && <LoadingDelay suspense={loadingDelay} />}
        </Suspense>
      </ErrorBoundary>
      <Toaster />
    </TranslationProvider>
  );
};

const container = document.getElementById('app');
if (!container) {
  throw new Error('Root container is missing in index.html');
}

// NOTE: React 18 Strict mode renders twice in DEV mode
// which leads to errors in components that use camera
// https://reactjs.org/docs/strict-mode.html#ensuring-reusable-state
createRoot(container).render(<Root />);
