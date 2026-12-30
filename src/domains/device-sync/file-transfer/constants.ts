/** Data-channel use case on which own devices ask each other for the files of synced messages. */
export const DEVICE_SYNC_FILE_USE_CASE_ID = 'device-sync-file';

export const FILE_NO_RESPONSE_TIMEOUT_MS = 30_000;

/** The whole file is held in memory while it arrives, so a larger one stays on the phone. */
export const MAX_FILE_BYTES = 100 * 1024 * 1024;
