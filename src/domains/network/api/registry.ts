import { createLocalStorageAdapter } from '@novasamatech/storage-adapter';

import { createChainConnection, createMetadataCache, createWsJsonRpcProvider } from '@/shared/chain-connection';
import { appActive$ } from '@/shared/utils';
import { type Chain } from '../chain/types';

import { CHAIN_REQUEST_TIMEOUT_MS, RPC_FOLLOW_LIMIT } from './constants';
import { type ChainClient } from './types';

const metadataCache = createMetadataCache({
  storage: createLocalStorageAdapter('chain-metadata'),
});

const chains = createChainConnection<Chain, ChainClient>({
  destroyDelay: 60 * 1000,
  createProvider: (chain, onStatusChanged) =>
    createWsJsonRpcProvider({ endpoints: chain.nodes.map(node => node.url), onStatusChanged }),
  followLimit: () => RPC_FOLLOW_LIMIT,
  clientOptions: chain => metadataCache.forChain(chain.genesisHash),
  async resolve(_chain, client) {
    const api = client.getUnsafeApi();
    await api.getStaticApis();
    await client.getBestBlocks();

    return { api, client };
  },
});

// Called from bootstrap so the bundler does not eliminate it under the project-wide `sideEffects: ["*.css"]`.
export function initChainConnectionLifecycle(): VoidFunction {
  const subscription = appActive$.subscribe(active => {
    if (active) {
      chains.resumeAll();
    } else {
      chains.pauseAll();
    }
  });

  return () => subscription.unsubscribe();
}

export const chainRegistry = {
  ...chains,

  async requestApi<Return>(chain: Chain, callback: (api: ChainClient) => Return): Promise<Awaited<Return>> {
    const { api, unlock } = await chains.lockApi(chain);

    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      return await Promise.race<Awaited<Return>>([
        Promise.resolve(callback(api)),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Chain request timed out after ${CHAIN_REQUEST_TIMEOUT_MS}ms`)),
            CHAIN_REQUEST_TIMEOUT_MS,
          );
        }),
      ]);
    } finally {
      if (timer !== null) clearTimeout(timer);
      unlock();
    }
  },
};
