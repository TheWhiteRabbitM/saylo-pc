import { type BundledStack } from '@parity/truapi-host';

import { type Chain } from '@/domains/network';

/** The network this build talks to. There is one: Polkadot mainnet. */
export type Environment = {
  /** The signed description of the network the pairing core reads. */
  stack: BundledStack;
  peopleChain: Chain;
  bulletinChain: Chain;
};
