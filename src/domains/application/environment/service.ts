import stackDocument from '~trinity/saylo-polkadot.json?raw';
import stackLinks from '~trinity/stacks.json';

import { chainService } from '@/domains/network';

import { type Environment } from './types';

const environment: Environment = {
  stack: { pointer: stackLinks['saylo-polkadot'], descriptor: new TextEncoder().encode(stackDocument) },
  peopleChain: chainService.getPeople(),
  bulletinChain: chainService.getBulletin(),
};

function getActive(): Environment {
  return environment;
}

export const environmentService = { getActive };
