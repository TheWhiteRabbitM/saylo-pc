/** The account the phone allowed to store files. `sign` keeps the secret out of everything that handles the upload. */
export type HopSigner = {
  publicKey: Uint8Array;
  sign: (payload: Uint8Array) => Uint8Array;
};

export type HopConnection = {
  canSubmit: (account: Uint8Array) => Promise<boolean>;
  /** Stores one encrypted entry. Its blake2b-256 hash is the name the recipient asks for. */
  submit: (params: HopSubmitParams) => Promise<void>;
  close: VoidFunction;
};

export type HopSubmitParams = [data: string, recipients: string[], signature: string, signer: string, timestamp: number];
