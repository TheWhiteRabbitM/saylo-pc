import { join } from 'path';

import { renderer, title } from '~config';
import { BrowserWindow, MessageChannelMain } from 'electron';

import { type CallWindowLaunch } from '@/shared/call-bridge';
import { ENVIRONMENT } from '../shared/constants/environment';

type CallWindowParams = {
  launch: CallWindowLaunch;
  mainWindow: BrowserWindow;
};

export function createCallWindow(params: CallWindowParams): BrowserWindow {
  const win = new BrowserWindow({
    title,
    width: 800,
    height: 660,
    resizable: false,
    center: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      devTools: !ENVIRONMENT.IS_PROD,
      preload: join(__dirname, 'call-window-preload.cjs'),
    },
  });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  // Load the main renderer bundle at the `/call` route (hash history). That
  // route is a sibling of the app's `_app` layout, so the call window shares the
  // bundle but runs no bootstrap / chat binding. Launch params + the
  // MessagePort are delivered below via the `call:init` handshake, not the URL.
  if (ENVIRONMENT.RENDERER_SOURCE === 'localhost') {
    win.loadURL(`${renderer.server.origin}/#/call`);
  } else {
    win.loadURL(`file://${__dirname}/index.html#/call`);
  }

  win.webContents.on('did-finish-load', () => {
    const { port1, port2 } = new MessageChannelMain();
    params.mainWindow.webContents.postMessage('call:bridge-port', { launch: params.launch }, [port1]);
    win.webContents.postMessage('call:init', { launch: params.launch }, [port2]);
  });

  return win;
}
