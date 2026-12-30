import { toHex } from '@novasamatech/scale';
import * as v from 'valibot';

import { type HexString } from '@/shared/types';

import { accountNamesSchema, chatKeyCodec } from './schemas';
import { type ConsumerIdentity, type DirectoryEntry } from './types';

const MAX_SEARCH_RESULTS = 30;

const textDecoder = new TextDecoder();

function decodeChatKey(encoded: HexString): HexString | null {
  try {
    return toHex(chatKeyCodec.dec(encoded).value.key);
  } catch {
    // A key type this app does not implement: the account keeps its name, without chat.
    return null;
  }
}

/** One `AccountNames` row, or `null` when the account has no usable name. */
function toConsumerIdentity(accountId: string, raw: unknown): ConsumerIdentity | null {
  const parsed = v.safeParse(accountNamesSchema, raw);
  if (!parsed.success) return null;

  const { lite, full } = parsed.output;
  const label = full?.label ?? lite?.label;
  if (!label) return null;

  return {
    accountId,
    username: textDecoder.decode(label),
    // Only the lite entry's key is used: it is the one the phone app encrypts to.
    chatKey: lite?.chat ? decodeChatKey(lite.chat) : null,
  };
}

function toDirectoryEntries(accountId: string, raw: unknown): DirectoryEntry[] {
  const parsed = v.safeParse(accountNamesSchema, raw);
  if (!parsed.success) return [];

  const labels = new Set<string>();
  for (const entry of [parsed.output.lite, parsed.output.full]) {
    if (entry) labels.add(textDecoder.decode(entry.label).toLowerCase());
  }

  return [...labels].map(label => ({ accountId, label }));
}

function normalizeQuery(query: string): string {
  return query.trim().replace(/^@/, '').toLowerCase();
}

/** Names that start with `query`, shortest first. */
function searchDirectory(entries: DirectoryEntry[], query: string): DirectoryEntry[] {
  const needle = normalizeQuery(query);
  if (!needle) return [];

  return entries
    .filter(entry => entry.label.startsWith(needle))
    .sort((a, b) => {
      if (a.label.length !== b.label.length) return a.label.length - b.label.length;
      if (a.label === b.label) return 0;

      return a.label < b.label ? -1 : 1;
    })
    .slice(0, MAX_SEARCH_RESULTS);
}

export const consumerIdentityService = {
  toConsumerIdentity,
  toDirectoryEntries,
  searchDirectory,
};
