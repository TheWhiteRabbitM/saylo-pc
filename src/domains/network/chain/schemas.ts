import * as v from 'valibot';

import { type HexString, hexString } from '@/shared/types';

export const genesisHash = v.pipe(
  hexString,
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- toLowerCase widens `0x${string}` to string; re-narrow for the brand
  v.transform(value => value.toLowerCase() as HexString),
  v.brand('GenesisHash'),
);
