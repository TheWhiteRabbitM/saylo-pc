import { type WebContents, session } from 'electron';

/** The call window alone may use the camera and the microphone; the main window may only copy text. */
export function setupPermissions(isCallWindow: (contents: WebContents | null) => boolean): void {
  const isAllowed = (contents: WebContents | null, permission: string) =>
    permission === 'media' ? isCallWindow(contents) : permission === 'clipboard-sanitized-write';

  session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => {
    callback(isAllowed(contents, permission));
  });
  session.defaultSession.setPermissionCheckHandler((contents, permission) => isAllowed(contents, permission));
}
