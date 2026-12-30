import { type WireProvider, VersionedHostRequestLoginRequest } from '@parity/truapi';
import { ACCOUNT_REQUEST_LOGIN } from '@parity/truapi/wire-table';

import { coreWireGateway } from '../core-wire/gateway';

import { loginResponseCodec } from './schemas';

/**
 * Ask the core to start a pairing over an already-open provider. Resolves with the
 * core's login outcome; the pairing deeplink itself arrives separately, through
 * `authStateChanged`.
 *
 * The provider is a parameter rather than something this gateway opens: it must be
 * the host's one reused auth provider, because each provider is a fresh core session
 * and a new one per attempt strands the previous pairing. Owning that lifetime is the
 * caller's job.
 */
async function requestLogin(provider: WireProvider, reason?: string): Promise<string> {
  const request = VersionedHostRequestLoginRequest.enc({ tag: 'V1', value: { reason } });
  const result = loginResponseCodec.dec(await coreWireGateway.callCore(provider, ACCOUNT_REQUEST_LOGIN, request));
  if (!result.success) throw new Error(`Login request failed: ${JSON.stringify(result.value)}`);

  return result.value.value;
}

export const coreAuthGateway = {
  requestLogin,
};
