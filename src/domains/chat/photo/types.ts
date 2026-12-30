/** A picture ready to be sent: re-encoded, so nothing the original file said about place, time or camera is left. */
export type Photo = {
  bytes: Uint8Array;
  mimeType: string;
  width: number;
  height: number;
  blurhash: string;
};

export type PhotoProblem = 'notAnImage' | 'tooLarge';

export type PhotoFailure = 'declined' | 'noAllowance' | 'phoneUnavailable' | 'network';

/** `phone`: waiting for the user to answer on the phone. */
export type PhotoUploadStage = 'preparing' | 'phone' | 'uploading';
