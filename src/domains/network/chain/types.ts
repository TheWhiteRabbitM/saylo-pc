import { type InferOutput } from 'valibot';

import { type genesisHash } from './schemas';

export type GenesisHash = InferOutput<typeof genesisHash>;

type RpcNode = {
  url: string;
  name: string;
};

export type Chain = {
  chainId: string;
  genesisHash: GenesisHash;
  name: string;
  nodes: RpcNode[];
  addressPrefix: number;
  /** Bulletin nodes that keep the attachments pool. Each holds its own pool, so they are not interchangeable. */
  hopNodes?: string[];
};
