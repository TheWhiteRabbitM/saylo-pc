import { type PolkadotClient } from 'polkadot-api';

// No runtime descriptors are bundled, so the chain api is untyped and every value read through it is validated by a
// schema in the module that reads it.
export type ChainApi = ReturnType<PolkadotClient['getUnsafeApi']>;

export type ChainClient = {
  client: PolkadotClient;
  api: ChainApi;
};
