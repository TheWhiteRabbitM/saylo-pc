import { contextBridge, ipcRenderer } from 'electron';

import { type CallWindowLaunch } from '@/shared/call-bridge';

declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- declaration merging requires interface
  interface Window {
    App: typeof API;
  }
}

function subscribe<Value>(channel: string, callback: (value: Value) => void): VoidFunction {
  const handler = (_: unknown, value: Value) => callback(value);
  ipcRenderer.on(channel, handler);

  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

const API = {
  getHostMetadata: (): Promise<{
    hostName: string;
    hostVersion: string;
    platformType: string;
    platformVersion: string;
  }> => ipcRenderer.invoke('getHostMetadata'),

  encryptSecret: (value: Uint8Array): Promise<Uint8Array> => ipcRenderer.invoke('secrets:encrypt', value),
  decryptSecret: (value: Uint8Array): Promise<Uint8Array> => ipcRenderer.invoke('secrets:decrypt', value),

  onWindowFocusChange: (callback: (isFocused: boolean) => void) => subscribe('window-focus-change', callback),
  exportLogs: (): Promise<{ success: boolean }> => ipcRenderer.invoke('exportLogs'),
  logRendererConsole: (level: 'debug' | 'info' | 'warn' | 'error', values: unknown[]) => {
    ipcRenderer.send('renderer:console-log', { level, values });
  },
  reload: () => {
    ipcRenderer.send('reload');
    return true as const;
  },

  showNotification: (options: { id: string; title: string; body: string }): Promise<void> =>
    ipcRenderer.invoke('showNotification', options),
  onNotificationClicked: (callback: (id: string) => void) => subscribe('notification-clicked', callback),
  clearNotificationsForSession: (sessionId: string): Promise<void> =>
    ipcRenderer.invoke('clearNotificationsForSession', sessionId),
  setBadgeCount: (count: number): Promise<void> => ipcRenderer.invoke('setBadgeCount', count),

  openCallWindow: (launch: CallWindowLaunch): Promise<void> => ipcRenderer.invoke('call:open', launch),
  focusCallWindow: (): void => ipcRenderer.send('call:focus'),
  onCallEnded: (callback: VoidFunction) => subscribe('call:ended', callback),
};

// A MessagePort cannot be handed to the renderer through contextBridge (context
// isolation strips its transferable methods). Instead, forward the transferred
// port into the main world via window.postMessage — the renderer's call bridge
// endpoint listens for `__callBridgePort` on the window `message` event.
ipcRenderer.on('call:bridge-port', (event, data: { launch: CallWindowLaunch }) => {
  // Target our own origin (not '*') so the transferred port is never delivered
  // to an unexpected origin; the endpoint additionally checks event.source.
  window.postMessage({ __callBridgePort: data }, window.location.origin, event.ports);
});

// Respond to main-process health checks (e.g. after macOS wake)
ipcRenderer.on('app:health-check', () => {
  ipcRenderer.send('app:health-check-response');
});

contextBridge.exposeInMainWorld('App', API);
