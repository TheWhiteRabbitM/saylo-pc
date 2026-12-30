import { Menu } from 'electron';

import { PLATFORM } from '../shared/constants/platform';

/**
 * The menu only carries the keyboard shortcuts (copy, paste, zoom, full screen): on Windows and Linux its bar stays
 * hidden, see `createWindow`.
 */
export function buildMenu(): Menu {
  return Menu.buildFromTemplate([
    ...(PLATFORM.IS_MAC ? [{ role: 'appMenu' as const }] : []),
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomIn', accelerator: 'CmdOrCtrl+=', visible: false },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'windowMenu' },
  ]);
}
