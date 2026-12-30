import { type JsonRpcConnection, type RequiredHostCallbacks } from '@parity/truapi-host';
import { type JsonRpcProvider } from 'polkadot-api';
import { toHex } from 'polkadot-api/utils';
import * as v from 'valibot';

import { type Chain, chainRegistry, chainService, genesisHash } from '@/domains/network';

type ChainCallbacks = Pick<RequiredHostCallbacks, 'chain' | 'extrinsicVersion' | 'features'>;

/**
 * Adapt a polkadot-api `JsonRpcProvider` (push-style: hand it a listener, get a
 * `send`/`disconnect` handle) to the core's `JsonRpcConnection`, which pulls
 * replies through `responses()`.
 *
 * Responses that arrive before the core asks for them are buffered, so no reply
 * is dropped between `connect` and the first `next()`.
 */
function openConnection(provider: JsonRpcProvider): JsonRpcConnection {
  const buffered: string[] = [];
  // `null` ends the generator; a string is a response. Anyone parked here when the
  // connection closes must be released with `null`, never with an empty string — the
  // core cannot tell that apart from a reply and would hand it to a subscription.
  const waiting: ((message: string | null) => void)[] = [];
  let closed = false;

  // polkadot-api hands the listener a parsed JSON-RPC message and expects a parsed
  // request back; the core works in raw strings on both sides. This is the only
  // place the two representations meet.
  const connection = provider(message => {
    const serialized = JSON.stringify(message);
    const resolve = waiting.shift();
    if (resolve) {
      resolve(serialized);
    } else {
      buffered.push(serialized);
    }
  });

  async function* responses(): AsyncGenerator<string> {
    while (!closed) {
      const buffedMessage = buffered.shift();
      if (buffedMessage !== undefined) {
        yield buffedMessage;
        continue;
      }

      const next = await new Promise<string | null>(resolve => {
        waiting.push(resolve);
        if (closed) resolve(null);
      });

      if (next === null) return;
      yield next;
    }
  }

  return {
    send(request) {
      // Defence in depth at a wire boundary, not the last line of it: the core's own
      // worker already catches a throwing `send` (`handleChainSend`) and warns. Kept
      // because the host cannot see a future core that stops doing so, and because a
      // malformed frame is one request's problem — log it and keep the pipe alive.
      try {
        connection.send(JSON.parse(request));
      } catch (error) {
        console.warn('[truapi] rpc send dropped', error);
      }
    },
    responses,
    close() {
      if (closed) return;
      closed = true;
      // Release anyone parked on `responses()` before tearing the socket down.
      for (const resolve of waiting.splice(0)) resolve(null);
      connection.disconnect();
    },
  };
}

function findChain(raw: string): Chain | undefined {
  const parsed = v.safeParse(genesisHash, raw);

  return parsed.success ? chainService.findByGenesis(parsed.output) : undefined;
}

/**
 * The host's chain surface: which chains it serves, and a JSON-RPC connection to
 * each. The core drives the chainHead state machine on top of these.
 */
export function createChainCallbacks(): ChainCallbacks {
  return {
    // The host builds no extrinsics: it signs statements only.
    extrinsicVersion: { transactionExtensionVersions: async () => ({ chains: [] }) },
    features: {
      featureSupported: async request => ({
        supported: request.tag === 'Chain' && Boolean(findChain(request.value.genesisHash)),
      }),
    },

    chain: {
      connect: async rawGenesisHash => {
        const chain = findChain(toHex(rawGenesisHash));
        if (!chain) {
          throw new Error(`No chain registered for genesis ${toHex(rawGenesisHash)}`);
        }

        return openConnection(chainRegistry.getProvider(chain));
      },
    },
  };
}
