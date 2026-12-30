import { consumerIdentityService } from './service';
import { type ConsumerIdentity, type DirectoryEntry } from './types';

// The part of polkadot-api's untyped api this module uses, so a spec can hand in a fake.
type NamesStorage = {
  getValue: (accountId: string) => Promise<unknown>;
  getEntries: () => Promise<{ keyArgs: unknown[]; value: unknown }[]>;
};
type NamesApi = { query: Record<string, Record<string, NamesStorage> | undefined> };

function accountNames(api: NamesApi): NamesStorage {
  const storage = api.query['DotnsGateway']?.['AccountNames'];
  if (!storage) throw new Error('[identity] DotnsGateway.AccountNames is missing on this runtime');

  return storage;
}

async function readIdentity(api: NamesApi, accountId: string): Promise<ConsumerIdentity | null> {
  return consumerIdentityService.toConsumerIdentity(accountId, await accountNames(api).getValue(accountId));
}

async function readDirectory(api: NamesApi): Promise<DirectoryEntry[]> {
  const rows = await accountNames(api).getEntries();

  return rows.flatMap(({ keyArgs: [accountId], value }) =>
    typeof accountId === 'string' ? consumerIdentityService.toDirectoryEntries(accountId, value) : [],
  );
}

export const consumerIdentityGateway = { readIdentity, readDirectory };
