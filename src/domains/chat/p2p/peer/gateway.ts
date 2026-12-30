/**
 * Peer resolution for P2P chat: username search and chat-key lookup, both read from the chain by
 * `@/domains/network`. No server learns whom the user looks for.
 */

import { fromHex } from 'polkadot-api/utils';

import { consumerIdentityUseCase } from '@/domains/network';
import { type SearchResult } from '../types';

function createPeerResolver(identities: typeof consumerIdentityUseCase = consumerIdentityUseCase) {
  const getIdentity = async (address: string) => {
    try {
      return await identities.getIdentity(address);
    } catch (error) {
      console.warn('[peer-resolver] identity lookup failed for %s (%s)', address, String(error));

      return null;
    }
  };

  return {
    async searchUsers(query: string): Promise<SearchResult[]> {
      const entries = await identities.searchNames(query);

      return entries.map(({ accountId, label }) => ({ accountId, username: label }));
    },

    async getPeerChatKey(address: string): Promise<Uint8Array | null> {
      const identity = await getIdentity(address);
      if (!identity?.chatKey) {
        console.warn('[peer-resolver] no chat key resolved for %s', address);

        return null;
      }

      return fromHex(identity.chatKey);
    },

    async getUsername(address: string): Promise<string | null> {
      const identity = await getIdentity(address);

      return identity?.username ?? null;
    },

    async getPeerContact(address: string): Promise<{ chatKey: Uint8Array; username: string } | null> {
      const identity = await getIdentity(address);
      if (!identity?.chatKey) return null;

      return { chatKey: fromHex(identity.chatKey), username: identity.username };
    },
  };
}

export const peerGateway = {
  createPeerResolver,
};
