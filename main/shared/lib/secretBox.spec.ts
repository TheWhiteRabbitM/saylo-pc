import { describe, expect, it } from 'vitest';

import { decryptWith, encryptWith } from './secretBox';

const cipher = {
  encryptString: (text: string) => Buffer.from(`locked:${text}`),
  decryptString: (encrypted: Buffer) => encrypted.toString().replace('locked:', ''),
};

describe('secretBox', () => {
  it('returns every byte value unchanged', () => {
    const secret = Uint8Array.from({ length: 256 }, (_, i) => i);

    const encrypted = encryptWith(cipher, secret);

    expect(encrypted).not.toEqual(secret);
    expect(decryptWith(cipher, encrypted)).toEqual(secret);
  });

  it('refuses anything that is not bytes', () => {
    expect(() => encryptWith(cipher, 'secret')).toThrow('Expected bytes');
    expect(() => decryptWith(cipher, null)).toThrow('Expected bytes');
  });
});
