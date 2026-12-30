import { toHex } from 'polkadot-api/utils';
import * as v from 'valibot';

import { canPromoteArgsCodec, rpcResponseSchema, submitResultSchema } from './schemas';
import { type HopConnection } from './types';

const CONNECT_TIMEOUT_MS = 15_000;
const REQUEST_TIMEOUT_MS = 60_000;
const SCALE_TRUE = '0x01';

type Waiter = { resolve: (result: unknown) => void; reject: (error: Error) => void };

/**
 * Opens one HOP server. The app's chain connections are not used: they move between nodes, while every HOP server keeps
 * its own files and the message names the one that has them.
 */
function connect(url: string, createSocket = (address: string) => new WebSocket(address)): Promise<HopConnection> {
  const socket = createSocket(url);
  const waiting = new Map<number, Waiter>();
  let lastId = 0;

  function rejectAll(error: Error): void {
    for (const waiter of waiting.values()) waiter.reject(error);
    waiting.clear();
  }

  function call(method: string, params: unknown[]): Promise<unknown> {
    return new Promise((resolve, reject) => {
      if (socket.readyState !== socket.OPEN) return reject(new Error('[hop] the connection is closed'));
      const id = ++lastId;
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(new Error(`[hop] ${method} timed out`));
      }, REQUEST_TIMEOUT_MS);
      waiting.set(id, {
        resolve: result => {
          clearTimeout(timer);
          resolve(result);
        },
        reject: error => {
          clearTimeout(timer);
          reject(error);
        },
      });
      socket.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
    });
  }

  function onMessage(event: MessageEvent): void {
    let message: unknown;
    try {
      message = JSON.parse(String(event.data));
    } catch {
      return;
    }
    const response = v.safeParse(rpcResponseSchema, message);
    if (!response.success) return;
    const { id, result, error } = response.output;
    const waiter = waiting.get(id);
    if (!waiter) return;
    waiting.delete(id);
    if (error) waiter.reject(new Error(`[hop] the server refused the request (code ${error.code})`));
    else waiter.resolve(result);
  }

  const connection: HopConnection = {
    async canSubmit(account) {
      const args = toHex(canPromoteArgsCodec.enc({ who: account, dataLength: 0 }));

      return (await call('state_call', ['HopRuntimeApi_can_account_promote', args])) === SCALE_TRUE;
    },
    async submit(params) {
      v.parse(submitResultSchema, await call('hop_submit', params));
    },
    close: () => socket.close(),
  };

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('[hop] the server did not answer'));
      socket.close();
    }, CONNECT_TIMEOUT_MS);
    socket.addEventListener('open', () => {
      clearTimeout(timer);
      resolve(connection);
    });
    socket.addEventListener('message', onMessage);
    socket.addEventListener('close', () => {
      clearTimeout(timer);
      const error = new Error('[hop] the connection closed');
      reject(error);
      rejectAll(error);
    });
  });
}

export const hopGateway = { connect };
