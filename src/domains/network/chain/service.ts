import { ASSET_HUB_CHAIN_ID, BULLETIN_CHAIN_ID, BUNDLED_CHAINS, PEOPLE_CHAIN_ID } from './constants';
import { type Chain, type GenesisHash } from './types';

function findByGenesis(genesisHash: GenesisHash): Chain | undefined {
  return BUNDLED_CHAINS.find(chain => chain.genesisHash === genesisHash);
}

function getById(chainId: string): Chain {
  const chain = BUNDLED_CHAINS.find(candidate => candidate.chainId === chainId);
  if (!chain) throw new Error(`[network] chain "${chainId}" is not bundled`);

  return chain;
}

export const chainService = {
  findByGenesis,
  getAssetHub: () => getById(ASSET_HUB_CHAIN_ID),
  getPeople: () => getById(PEOPLE_CHAIN_ID),
  getBulletin: () => getById(BULLETIN_CHAIN_ID),
};
