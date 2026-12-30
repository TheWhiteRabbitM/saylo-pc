/** The same limits as `HopService.kt`: a server takes entries of about 2 MB. */
export const CHUNK_SIZE_BYTES = 2_000_000;
export const INLINE_MAX_BYTES = CHUNK_SIZE_BYTES - 64;

export const TICKET_BYTES = 32;
export const NONCE_BYTES = 12;
