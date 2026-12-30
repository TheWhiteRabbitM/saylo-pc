type TextCipher = {
  encryptString: (text: string) => Buffer;
  decryptString: (encrypted: Buffer) => string;
};

function toBytes(value: unknown): Uint8Array {
  if (!(value instanceof Uint8Array)) throw new TypeError('Expected bytes');

  return value;
}

/** The system's cipher takes text, so the bytes travel through it as base64. */
export function encryptWith(cipher: TextCipher, value: unknown): Uint8Array {
  return new Uint8Array(cipher.encryptString(Buffer.from(toBytes(value)).toString('base64')));
}

export function decryptWith(cipher: TextCipher, value: unknown): Uint8Array {
  return new Uint8Array(Buffer.from(cipher.decryptString(Buffer.from(toBytes(value))), 'base64'));
}
