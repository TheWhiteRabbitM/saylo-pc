import { produce } from 'immer';

import { createQueryResource } from '@/shared/resource';
import { chainRegistry } from '../api/registry';
import { chainService } from '../chain/service';

import { consumerIdentityGateway } from './gateway';
import { type ConsumerIdentity, type DirectoryEntry } from './types';

const STALE_AFTER_MS = 5 * 60 * 1000;

/** One account's public name and chat key. */
export const consumerIdentityResource = createQueryResource<{ accountId: string }>({
  key: ({ accountId }) => accountId,
})
  .request<ConsumerIdentity | null>(({ accountId }) =>
    chainRegistry.requestApi(chainService.getAssetHub(), ({ api }) => consumerIdentityGateway.readIdentity(api, accountId)),
  )
  .mock(() => null)
  .timeout(15_000)
  .retry({ count: 2, delay: 300 })
  .cache<Record<string, ConsumerIdentity | null>>({
    initial: {},
    staleAfter: STALE_AFTER_MS,
    map(cache, identity, { accountId }) {
      return produce(cache, draft => {
        draft[accountId] = identity;
      });
    },
  })
  .build();

/** Every public name. The search runs on this copy, so what the user types never leaves the computer. */
export const nameDirectoryResource = createQueryResource<object>({
  key: () => 'directory',
})
  .request<DirectoryEntry[]>(() =>
    chainRegistry.requestApi(chainService.getAssetHub(), ({ api }) => consumerIdentityGateway.readDirectory(api)),
  )
  .mock(() => [])
  .timeout(30_000)
  .retry({ count: 1, delay: 500 })
  .cache<DirectoryEntry[]>({
    initial: [],
    staleAfter: STALE_AFTER_MS,
    map: (_, entries) => entries,
  })
  .build();
