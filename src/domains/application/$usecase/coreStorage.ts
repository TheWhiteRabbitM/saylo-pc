import { type SecretsGateway, secretsGateway } from '../core-storage/gateway';
import { coreStorageRepository } from '../core-storage/repository';

/**
 * Read one of the core's slots. A value this computer can no longer decrypt (a profile copied from another computer or
 * another user) is dropped, which makes the app ask to pair again.
 */
async function readSlot(encodedKey: Uint8Array, secrets: SecretsGateway = secretsGateway): Promise<Uint8Array | undefined> {
  const encrypted = await coreStorageRepository.readSlot(encodedKey);
  if (!encrypted) return undefined;

  try {
    return await secrets.decrypt(encrypted);
  } catch (error) {
    console.warn('[core-storage] a stored slot cannot be decrypted here; dropping it', error);
    await coreStorageRepository.clearSlot(encodedKey);

    return undefined;
  }
}

/** Store one of the core's slots. Rejects when the system cannot encrypt: a secret is never written in the clear. */
async function writeSlot(encodedKey: Uint8Array, value: Uint8Array, secrets: SecretsGateway = secretsGateway): Promise<void> {
  await coreStorageRepository.writeSlot(encodedKey, await secrets.encrypt(value));
}

function clearSlot(encodedKey: Uint8Array): Promise<void> {
  return coreStorageRepository.clearSlot(encodedKey);
}

export const coreStorageUseCase = { readSlot, writeSlot, clearSlot };
