import { join } from 'path';

import { main, renderer, title } from '~config';
import { BrowserWindow, Menu, session, shell } from 'electron';
import windowStateKeeper from 'electron-window-state';

import { ENVIRONMENT } from '../shared/constants/environment';
import { PLATFORM } from '../shared/constants/platform';
import { toExternalLink } from '../shared/lib/externalLinks';

import { buildMenu } from './menu';

// The app draws dark only; painting the window before the page does avoids a white flash.
const WINDOW_BACKGROUND = '#0b0f1e';

export function createWindow(): BrowserWindow {
  const mainWindowState = windowStateKeeper({
    defaultWidth: main.window.defaultWidth,
    defaultHeight: main.window.defaultHeight,
  });

  const window = new BrowserWindow({
    title,
    x: mainWindowState.x,
    y: mainWindowState.y,
    minWidth: main.window.width,
    minHeight: main.window.height,
    width: Math.max(mainWindowState.width, main.window.width),
    height: Math.max(mainWindowState.height, main.window.height),
    show: false,
    backgroundColor: WINDOW_BACKGROUND,

    titleBarStyle: PLATFORM.IS_MAC ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 16, y: 16 },

    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      devTools: !ENVIRONMENT.IS_PROD,
      preload: join(__dirname, 'preload.cjs'),
    },
  });

  if (ENVIRONMENT.RENDERER_SOURCE === 'localhost') {
    window.loadURL(renderer.server.origin);
  } else {
    window.loadURL('file://' + __dirname + '/index.html');
  }

  // The app's own page has the opaque origin of a file, which public nodes may refuse.
  session.defaultSession.webRequest.onBeforeSendHeaders((details, callback) => {
    details.requestHeaders['User-Agent'] = 'SayLo';
    delete details.requestHeaders['Origin'];
    callback({ requestHeaders: details.requestHeaders });
  });

  window.webContents.setWindowOpenHandler(details => {
    const link = toExternalLink(details.url);
    if (link) void shell.openExternal(link);

    return { action: 'deny' };
  });

  window.on('focus', () => {
    window.webContents.send('window-focus-change', true);
  });

  window.on('blur', () => {
    window.webContents.send('window-focus-change', false);
  });

  window.on('ready-to-show', () => window.show());

  window.on('close', () => {
    for (const w of BrowserWindow.getAllWindows()) {
      w.destroy();
    }
  });

  Menu.setApplicationMenu(buildMenu());
  if (!PLATFORM.IS_MAC) {
    window.setMenuBarVisibility(false);
  }
  mainWindowState.manage(window);

  return window;
}
