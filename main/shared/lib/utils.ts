/** The operating system's name, as the pairing request gives it to the phone. */
export const getOsType = (): string => {
  switch (process.platform) {
    case 'darwin':
      return 'macOS';
    case 'win32':
      return 'Windows';
    case 'linux':
      return 'Linux';
    default:
      return 'Unknown';
  }
};
