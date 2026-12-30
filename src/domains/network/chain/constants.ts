import * as v from 'valibot';

import { genesisHash } from './schemas';
import { type Chain } from './types';

export const ASSET_HUB_CHAIN_ID = 'release-ah';
export const PEOPLE_CHAIN_ID = 'release-people';
export const BULLETIN_CHAIN_ID = 'release-bulletin';

const POLKADOT_RELAY_ID = '91b171bb158e2d3848fa23a9f1c25182fb8e20313b2c1eb49219da7a70ce90c3';

const hash = (value: string) => v.parse(genesisHash, `0x${value}`);

// The same chain ids, genesis hashes and node lists as SayLo for Android's `saylo_config.json`. The signed stack in
// `.trinity/` carries the same values for the pairing core, so the two change together.
export const BUNDLED_CHAINS: Chain[] = [
  {
    chainId: POLKADOT_RELAY_ID,
    genesisHash: hash(POLKADOT_RELAY_ID),
    name: 'Polkadot',
    addressPrefix: 0,
    nodes: [
      { url: 'wss://apps-rpc.polkadot.io', name: 'Public node' },
      { url: 'wss://dot-rpc.stakeworld.io', name: 'Stakeworld node' },
      { url: 'wss://rpc-polkadot.luckyfriday.io', name: 'LuckyFriday node' },
      { url: 'wss://polkadot-rpc.n.dwellir.com', name: 'Dwellir node' },
      { url: 'wss://polkadot-rpc.publicnode.com', name: 'Allnodes node' },
      { url: 'wss://rpc-polkadot.helixstreet.io', name: 'Helixstreet node' },
    ],
  },
  {
    chainId: ASSET_HUB_CHAIN_ID,
    genesisHash: hash('68d56f15f85d3136970ec16946040bc1752654e906147f7e43e9d539d7c3de2f'),
    name: 'Polkadot Asset Hub',
    addressPrefix: 0,
    nodes: [
      { url: 'wss://asset-hub-polkadot-rpc.n.dwellir.com', name: 'Dwellir node' },
      { url: 'wss://polkadot-asset-hub-rpc.polkadot.io', name: 'Parity node' },
      { url: 'wss://rpc-asset-hub-polkadot.stakeworld.io', name: 'Stakeworld node' },
      { url: 'wss://rpc-asset-hub-polkadot.luckyfriday.io', name: 'LuckyFriday node' },
    ],
  },
  {
    chainId: PEOPLE_CHAIN_ID,
    genesisHash: hash('67fa177a097bfa18f77ea95ab56e9bcdfeb0e5b8a40e46298bb93e16b6fc5008'),
    name: 'Polkadot People',
    addressPrefix: 0,
    nodes: [
      { url: 'wss://polkadot-people-rpc.polkadot.io', name: 'Parity node' },
      { url: 'wss://rpc-people-polkadot.luckyfriday.io', name: 'LuckyFriday node' },
      { url: 'wss://people-polkadot-rpc.n.dwellir.com', name: 'Dwellir node' },
      { url: 'wss://people-polkadot-2-rpc.n.dwellir.com', name: 'Dwellir node 2' },
      { url: 'wss://rpc-people-polkadot.stakeworld.io', name: 'Stakeworld node' },
      { url: 'wss://rpc2-people-polkadot.stakeworld.io', name: 'Stakeworld node 2' },
      { url: 'wss://rpc3-people-polkadot.stakeworld.io', name: 'Stakeworld node 3' },
    ],
  },
  {
    chainId: BULLETIN_CHAIN_ID,
    genesisHash: hash('2761c95259d59e55ae3daf756c1413b46e45a5a2987299f8ef8e5d8e4776cbc4'),
    name: 'Polkadot Bulletin',
    addressPrefix: 0,
    nodes: [
      { url: 'wss://bulletin-rpc.polkadot.io', name: 'Parity node' },
      { url: 'wss://rpc-bulletin.luckyfriday.io', name: 'LuckyFriday node' },
      { url: 'wss://bulletin-polkadot-rpc.n.dwellir.com', name: 'Dwellir node' },
      { url: 'wss://rpc-bulletin-polkadot.helixstreet.io', name: 'Helixstreet node' },
      { url: 'wss://rpc.interweb-it.com/bulletin-polkadot', name: 'Interweb-IT node' },
      { url: 'wss://polkadot-mainnet-bulletin.linkpool.com', name: 'LinkPool node' },
    ],
    hopNodes: [
      'wss://bulletin.dpstk.de',
      'wss://bulletin.faradaynodes.com',
      'wss://bulletin-rpc.obis.dev',
      'wss://rpc.interweb-it.com/bulletin-polkadot-col',
      'wss://bulletin.tservices.es:30549',
      'wss://bulletin.rubynodes.io',
      'wss://bulletin.amperfix.de',
    ],
  },
];
