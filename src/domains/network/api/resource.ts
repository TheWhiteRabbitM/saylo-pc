import { Observable, of } from 'rxjs';

import { createStreamResource } from '@/shared/resource';
import { type Chain } from '../chain/types';

import { chainRegistry } from './registry';

type Status = ReturnType<typeof chainRegistry.status>;

/** One chain's connection status: the current one first, then every change. */
export const chainConnectionStatusResource = createStreamResource<Chain>({
  key: chain => chain.genesisHash,
})
  .subscribe<Status>(
    chain =>
      new Observable<Status>(subscriber => {
        subscriber.next(chainRegistry.status(chain.genesisHash));

        return chainRegistry.onStatusChanged(chain.genesisHash, status => subscriber.next(status));
      }),
  )
  .mock(() => of('connected'))
  .cache<Record<string, Status>>({
    initial: {},
    map: (cache, status, chain) => ({ ...cache, [chain.genesisHash]: status }),
  })
  .build();
