import { type WebContents, ipcMain, safeStorage } from 'electron';

import { decryptWith, encryptWith } from '../shared/lib/secretBox';

/**
 * Encrypts the renderer's secrets with a key the operating system keeps for the signed-in user (DPAPI on Windows).
 *
 * Only the main window may ask, and there is no fallback: a system that offers no real key store makes the pairing fail
 * rather than leave the keys readable on disk.
 */
export function setupSecrets(getMainWebContents: () => WebContents | null): void {
  const assertAllowed = (sender: WebContents) => {
    if (sender !== getMainWebContents()) throw new Error('Secrets are not available to this window');
    if (!safeStorage.isEncryptionAvailable()) throw new Error('This system offers no secure key store');
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
      throw new Error('This system offers no secure key store');
    }
  };

  ipcMain.handle('secrets:encrypt', (event, value: unknown) => {
    assertAllowed(event.sender);

    return encryptWith(safeStorage, value);
  });

  ipcMain.handle('secrets:decrypt', (event, value: unknown) => {
    assertAllowed(event.sender);

    return decryptWith(safeStorage, value);
  });
}
