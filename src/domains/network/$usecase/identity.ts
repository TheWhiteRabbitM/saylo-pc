import { firstValueFrom } from 'rxjs';

import { consumerIdentityResource, nameDirectoryResource } from '../identity/resource';
import { consumerIdentityService } from '../identity/service';
import { type ConsumerIdentity, type DirectoryEntry } from '../identity/types';

function getIdentity(accountId: string): Promise<ConsumerIdentity | null> {
  return firstValueFrom(consumerIdentityResource.read$({ accountId }));
}

async function searchNames(query: string): Promise<DirectoryEntry[]> {
  const entries = await firstValueFrom(nameDirectoryResource.read$({}));

  return consumerIdentityService.searchDirectory(entries, query);
}

export const consumerIdentityUseCase = { getIdentity, searchNames };
