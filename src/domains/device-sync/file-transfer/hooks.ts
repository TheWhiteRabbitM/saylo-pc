import { useRead } from '@/shared/hooks';

import { downloadedFileResource } from './resource';

export const useDownloadedFile = (identifierHex: string) => {
  return useRead(downloadedFileResource, {
    params: { identifierHex },
    defaultValue: null,
    map: (cache, params) => cache[params.identifierHex] ?? null,
  });
};
