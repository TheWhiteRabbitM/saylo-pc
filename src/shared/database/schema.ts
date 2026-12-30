import Dexie from 'dexie';

import { type CoreStorageRow } from './types';

const dexie = new Dexie('saylo-app');
dexie.version(1).stores({ coreStorage: 'key' });

export const database = {
  coreStorage: dexie.table<CoreStorageRow, string>('coreStorage'),
};
