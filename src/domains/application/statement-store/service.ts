import { createLazyClient, createPapiStatementStoreAdapter } from '@novasamatech/statement-store';
import { Subject } from 'rxjs';

import { chainRegistry } from '@/domains/network';
import { environmentService } from '../environment/service';

import { createReconnectAwareSubscribe } from './reconnectAwareSubscribe';
import { shouldSurfaceSubmitError } from './submitErrorGate';

const peopleChain = environmentService.getActive().peopleChain;

export const lazyClient = createLazyClient(chainRegistry.getProvider(peopleChain));

// TODO reimplement, we don't do direct rx streams handling here
export const submitError$ = new Subject<Error>();

// `createPapiStatementStoreAdapter` CONNECTS the client eagerly (it calls
// `getRequestFn`), so the base adapter, and the reconnect wrapper built on it, are
// created on first use. Importing this module therefore never connects.
type Adapter = ReturnType<typeof createPapiStatementStoreAdapter>;

let baseAdapter: Adapter | null = null;

function getBaseAdapter(): Adapter {
  baseAdapter ??= createPapiStatementStoreAdapter(lazyClient);
  return baseAdapter;
}

// Re-issue subscriptions on reconnect: a paused/resumed WebSocket leaves the
// substrate-client demuxer keyed on the old subscription id, so notifications
// silently go missing until reload.
let reconnectAware: ReturnType<typeof createReconnectAwareSubscribe> | null = null;

function getReconnectAware(): ReturnType<typeof createReconnectAwareSubscribe> {
  reconnectAware ??= createReconnectAwareSubscribe({
    inner: (filter, callback) => getBaseAdapter().subscribeStatements(filter, callback),
    onStatusChanged: callback => chainRegistry.onStatusChanged(peopleChain.genesisHash, callback),
  });
  return reconnectAware;
}

export const statementStoreAdapter: Adapter = {
  queryStatements(filter, destination) {
    return getBaseAdapter().queryStatements(filter, destination);
  },
  submitStatement(statement) {
    return getBaseAdapter()
      .submitStatement(statement)
      .mapErr(e => {
        if (shouldSurfaceSubmitError(e)) submitError$.next(e);
        return e;
      });
  },
  subscribeStatements(filter, callback) {
    return getReconnectAware().subscribe(filter, callback);
  },
};
