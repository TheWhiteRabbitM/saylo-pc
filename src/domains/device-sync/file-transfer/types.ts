export type FileRequest = {
  messageId: string;
  identifier: Uint8Array;
};

/**
 * `offline`: no open connection to the phone. `notStored`: the phone does not have the file. `downloading`: the phone
 * is still fetching it. `tooLarge` and `failed`: the transfer was refused or broke off.
 */
export type FileFailure = 'offline' | 'notStored' | 'downloading' | 'tooLarge' | 'failed';

export type FileResult = { status: 'received'; bytes: Uint8Array } | { status: FileFailure };

export type FileClient = {
  request: (request: FileRequest) => Promise<FileResult>;
  close: VoidFunction;
};
