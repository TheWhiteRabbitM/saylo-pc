import { liveQuery } from 'dexie';
import { Observable, map, of } from 'rxjs';

import { createStreamResource } from '@/shared/resource';
// eslint-disable-next-line boundaries/dependencies -- a direct sub-path import, as in ../applier.ts
import { type DownloadedFileBlob, getDownloadedFile } from '@/domains/chat/p2p/repository';

/** The file of one attachment, or `null` while this computer does not have it. */
export const downloadedFileResource = createStreamResource<{ identifierHex: string }>({
  key: ({ identifierHex }) => identifierHex,
})
  .subscribe<Nullable<DownloadedFileBlob>>(({ identifierHex }) =>
    new Observable<DownloadedFileBlob | undefined>(subscriber => {
      const subscription = liveQuery(() => getDownloadedFile(identifierHex)).subscribe(subscriber);

      return () => subscription.unsubscribe();
    }).pipe(map(file => file ?? null)),
  )
  .mock(() => of(null))
  .cache<Record<string, Nullable<DownloadedFileBlob>>>({
    initial: {},
    map: (cache, file, { identifierHex }) => ({ ...cache, [identifierHex]: file }),
  })
  .build();
