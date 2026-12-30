import { describe, expect, it, vi } from 'vitest';

import { peerGateway } from './gateway';

const ADDRESS = '5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY';
const CHAT_KEY = `0x${'07'.repeat(32)}` as const;

function resolverWith(overrides: Partial<Parameters<typeof peerGateway.createPeerResolver>[0]>) {
  return peerGateway.createPeerResolver({
    getIdentity: async accountId => ({ accountId, username: 'alice.01', chatKey: CHAT_KEY }),
    searchNames: async () => [],
    ...overrides,
  });
}

describe('peerGateway.createPeerResolver', () => {
  it('maps directory entries to search results', async () => {
    const resolver = resolverWith({ searchNames: async () => [{ accountId: ADDRESS, label: 'alice.01' }] });

    await expect(resolver.searchUsers('ali')).resolves.toEqual([{ accountId: ADDRESS, username: 'alice.01' }]);
  });

  it('returns the contact with its chat key as bytes', async () => {
    await expect(resolverWith({}).getPeerContact(ADDRESS)).resolves.toEqual({
      chatKey: new Uint8Array(32).fill(7),
      username: 'alice.01',
    });
  });

  it('resolves no contact when the record has no usable chat key', async () => {
    const resolver = resolverWith({ getIdentity: async accountId => ({ accountId, username: 'alice.01', chatKey: null }) });

    await expect(resolver.getPeerContact(ADDRESS)).resolves.toBeNull();
  });

  it('answers null instead of throwing when the lookup fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const resolver = resolverWith({ getIdentity: () => Promise.reject(new Error('offline')) });

    await expect(resolver.getPeerChatKey(ADDRESS)).resolves.toBeNull();
    await expect(resolver.getUsername(ADDRESS)).resolves.toBeNull();
    warn.mockRestore();
  });
});
