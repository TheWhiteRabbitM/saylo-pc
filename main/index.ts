import 'source-map-support/register';

import { version as appVersion } from '~config';
import { type BrowserWindow, app, ipcMain, nativeTheme } from 'electron';

import { type CallWindowLaunch } from '@/shared/call-bridge';

import { createCallWindow } from './factories/callWindow';
import { setupAppCrashMonitoring, setupWindowCrashRecovery } from './factories/crash-recovery';
import { runAppSingleInstance } from './factories/instance';
import { setupLogExport, setupLogger } from './factories/logs';
import { setupPermissions } from './factories/permissions';
import { setupPowerMonitor } from './factories/power-monitor';
import { setupSecrets } from './factories/secrets';
import { createWindow } from './factories/window';
import { setupNotifications } from './notifications';
import { APP_USER_MODEL_ID, HOST_NAME } from './shared/constants/identity';
import { PLATFORM } from './shared/constants/platform';
import { getOsType } from './shared/lib/utils';

// Applied before requestSingleInstanceLock: the lock is keyed on userData, so a second profile
// also gets its own lock.
if (process.env['ELECTRON_USER_DATA']) {
  app.setPath('userData', process.env['ELECTRON_USER_DATA']);
}

function bringForward(window: BrowserWindow): void {
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

runAppSingleInstance(async () => {
  let mainWindow: BrowserWindow | null = null;
  // The single active call window. Retained so the renderer can focus it
  // (return-to-call bar) and learn when it closes.
  let activeCallWindow: BrowserWindow | null = null;

  setupLogger();
  setupAppCrashMonitoring();

  app.setAppUserModelId(APP_USER_MODEL_ID);
  app.commandLine.appendSwitch('force-color-profile', 'srgb');
  // A call's sound starts when the peer answers, which is not a click in this window.
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

  // Neither window ever leaves the app's own page.
  app.on('web-contents-created', (_, contents) => {
    contents.on('will-navigate', event => event.preventDefault());
    contents.on('will-attach-webview', event => event.preventDefault());
  });

  app.on('second-instance', () => {
    if (mainWindow) bringForward(mainWindow);
  });

  await app.whenReady();

  nativeTheme.themeSource = 'dark';
  setupPermissions(contents => contents !== null && contents === activeCallWindow?.webContents);
  setupSecrets(() => mainWindow?.webContents ?? null);
  setupLogExport();
  setupNotifications(() => mainWindow);

  function openMainWindow(): void {
    const window = createWindow();
    mainWindow = window;
    window.on('closed', () => {
      if (mainWindow === window) mainWindow = null;
    });
    setupWindowCrashRecovery(window);
    setupPowerMonitor(window);
  }

  ipcMain.handle('call:open', (_event, launch: CallWindowLaunch) => {
    if (!mainWindow) {
      console.warn('[call] call:open received but mainWindow is null — ignoring');
      return;
    }
    // A window that died without its 'closed' handler running would otherwise
    // block every later call.
    if (activeCallWindow?.isDestroyed()) activeCallWindow = null;
    // Only one call at a time: the bridge owns a single MessagePort, so a second
    // window would orphan the first — unreachable by call:focus, yet still firing
    // call:ended for a call that is still running.
    if (activeCallWindow) {
      console.warn('[call] call:open while a call is active — focusing the existing window');
      bringForward(activeCallWindow);

      return;
    }
    const callWindow = createCallWindow({ launch, mainWindow });
    activeCallWindow = callWindow;
    // When the call window closes (user ended, peer ended + terminal dwell, or
    // manual close), tell the renderer so it can drop the return-to-call bar.
    callWindow.on('closed', () => {
      if (activeCallWindow === callWindow) activeCallWindow = null;
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('call:ended');
    });
  });

  ipcMain.on('call:focus', () => {
    if (activeCallWindow && !activeCallWindow.isDestroyed()) bringForward(activeCallWindow);
  });

  ipcMain.on('reload', () => mainWindow?.webContents.reload());

  ipcMain.handle('setBadgeCount', (_event, count: number) => {
    app.setBadgeCount(count);
  });

  // Shown by the phone when it asks to confirm the pairing.
  ipcMain.handle('getHostMetadata', () => ({
    hostName: HOST_NAME,
    hostVersion: appVersion,
    platformType: getOsType(),
    platformVersion: process.getSystemVersion(),
  }));

  app.on('activate', () => {
    if (mainWindow === null) openMainWindow();
  });

  app.on('window-all-closed', () => {
    if (!PLATFORM.IS_MAC) {
      app.quit();
    }
  });

  openMainWindow();
});
