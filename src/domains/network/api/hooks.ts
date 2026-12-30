import { useRead } from '@/shared/hooks';
import { type Chain } from '../chain/types';

import { chainConnectionStatusResource } from './resource';

export const useChainConnectionStatus = (chain: Chain) => {
  return useRead(chainConnectionStatusResource, {
    params: chain,
    defaultValue: null,
    map: (cache, { genesisHash }) => cache[genesisHash] ?? null,
  });
};
