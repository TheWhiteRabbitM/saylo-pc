import {
  type WireProvider,
  MESSAGE_TYPE_REQUEST,
  MESSAGE_TYPE_RESPONSE,
  decodeWireMessage,
  encodeWireMessage,
} from '@parity/truapi';

type CoreMethod = { trait: number; method: number };

let requestSeq = 0;

/** Sends one request to the core over an already-open provider and resolves with the encoded response payload. */
function callCore(provider: WireProvider, { trait, method }: CoreMethod, value: Uint8Array): Promise<Uint8Array> {
  const requestId = `saylo:${trait}.${method}:${++requestSeq}`;
  const frame = encodeWireMessage({
    requestId,
    payload: {
      // Codec 2 addresses a frame by (trait, method) plus the leg it carries,
      // rather than by one discriminant per leg.
      traitId: trait,
      methodId: method,
      messageType: MESSAGE_TYPE_REQUEST,
      value,
    },
  });

  if (frame.isErr()) return Promise.reject(frame.error);

  return new Promise<Uint8Array>((resolve, reject) => {
    let settled = false;

    const finish = (run: VoidFunction) => {
      if (settled) return;
      settled = true;
      unsubscribeMessage();
      unsubscribeClose?.();
      run();
    };

    const unsubscribeMessage = provider.subscribe(message => {
      const decoded = decodeWireMessage(message);
      if (decoded.isErr()) {
        finish(() => reject(decoded.error));

        return;
      }

      const { requestId: id, payload } = decoded.value;
      if (
        id !== requestId ||
        payload.traitId !== trait ||
        payload.methodId !== method ||
        payload.messageType !== MESSAGE_TYPE_RESPONSE
      ) {
        return;
      }

      finish(() => resolve(payload.value));
    });

    const unsubscribeClose = provider.subscribeClose?.(error => finish(() => reject(error)));

    provider.postMessage(frame.value);
  });
}

export const coreWireGateway = { callCore };
