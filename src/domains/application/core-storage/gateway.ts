import { assert } from '@/shared/utils';

type SecretsBridge = {
  encryptSecret: (value: Uint8Array) => Promise<Uint8Array>;
  decryptSecret: (value: Uint8Array) => Promise<Uint8Array>;
};

function bridge(): SecretsBridge {
  assert(window.App, '[core-storage] secrets need the desktop shell');

  return window.App;
}

/** Encrypts with the key the operating system keeps for this user. Rejects when the system offers none. */
function encrypt(value: Uint8Array): Promise<Uint8Array> {
  return bridge().encryptSecret(value);
}

function decrypt(value: Uint8Array): Promise<Uint8Array> {
  return bridge().decryptSecret(value);
}

export const secretsGateway = { encrypt, decrypt };
export type SecretsGateway = typeof secretsGateway;
