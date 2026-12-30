// @vitest-environment happy-dom

import { type AuthState } from '@parity/truapi-host';
import { act, renderHook, waitFor } from '@testing-library/react';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { toast } from '@/shared/components';
import { TranslationProvider } from '@/shared/translation';
import { chainConnectionStatusResource } from '@/domains/network';
import { truapiRuntimeUseCase } from '@/aggregates/truapi-runtime';

import { usePairing } from './usePairing';

const disconnected: AuthState = { tag: 'Disconnected', value: undefined };
const pairing: AuthState = { tag: 'Pairing', value: { deeplink: 'polkadotapp://pair?handshake=0x00' } };
const authenticating: AuthState = { tag: 'Authenticating', value: undefined };
const connected: AuthState = { tag: 'Connected', value: { publicKey: `0x${'00'.repeat(32)}` } };
const loginFailed: AuthState = { tag: 'LoginFailed', value: { kind: 'Other', reason: 'boom' } };

const publish = (state: AuthState) => act(() => truapiRuntimeUseCase.publishAuthState(state));

const renderPairing = (onConnected: VoidFunction = vi.fn()) =>
  renderHook(() => usePairing({ onConnected }), { wrapper: TranslationProvider });

const settle = async (result: { current: ReturnType<typeof usePairing> }) => {
  await waitFor(() => expect(result.current.card.kind).not.toBe('connection'));
};

beforeEach(() => {
  vi.spyOn(truapiRuntimeUseCase, 'requestLogin').mockResolvedValue('');
  chainConnectionStatusResource.instead(() => of('connected'));
});

afterEach(() => {
  act(() => truapiRuntimeUseCase.dispose());
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('usePairing', () => {
  it('requests a login', async () => {
    const { result } = renderPairing();
    await settle(result);

    publish(disconnected);

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);
  });

  it('does not request again while pairing', async () => {
    const { result, rerender } = renderPairing();
    await settle(result);

    publish(pairing);
    rerender();

    expect(truapiRuntimeUseCase.requestLogin).not.toHaveBeenCalled();
  });

  it('does not request twice for one wait', async () => {
    const { result, rerender } = renderPairing();
    await settle(result);

    publish(disconnected);
    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);

    rerender();

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);
  });

  it('offers a retry after a rejected request', async () => {
    vi.mocked(truapiRuntimeUseCase.requestLogin).mockRejectedValueOnce(new Error('x'));
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderPairing();
    await settle(result);

    publish(disconnected);
    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.card).toMatchObject({ kind: 'error', error: 'generic' }));
    expect(consoleError).toHaveBeenCalled();

    act(() => result.current.retry());
    expect(result.current.card.kind).toBe('loading');

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(2);
  });

  it('requests again after the core returns to Disconnected', async () => {
    const { result } = renderPairing();
    await settle(result);

    publish(disconnected);
    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);

    publish(pairing);
    publish(disconnected);

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(2);
  });

  it('gates a session restored at boot', async () => {
    const onConnected = vi.fn();
    const { result } = renderPairing(onConnected);
    await settle(result);

    publish(authenticating);
    expect(result.current.bootReconnecting).toBe(true);

    publish(connected);

    expect(onConnected).toHaveBeenCalledTimes(1);
  });

  it('retry requests a login', async () => {
    const { result } = renderPairing();
    await settle(result);

    act(() => result.current.retry());

    expect(truapiRuntimeUseCase.requestLogin).toHaveBeenCalledTimes(1);
  });

  describe('error toast', () => {
    const noFreeSlots: AuthState = { tag: 'LoginFailed', value: { kind: 'NoFreeAllowanceSlots', reason: 'full' } };

    it('toasts a generic failure once', async () => {
      const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
      const { result } = renderPairing();
      await settle(result);

      publish(loginFailed);

      expect(toastError).toHaveBeenCalledTimes(1);
    });

    it('does not toast again for the same failure re-published', async () => {
      const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
      const { result } = renderPairing();
      await settle(result);

      publish(loginFailed);
      publish({ ...loginFailed });

      expect(toastError).toHaveBeenCalledTimes(1);
    });

    it('does not toast when no allowance slot is free', async () => {
      const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
      const { result } = renderPairing();
      await settle(result);

      publish(noFreeSlots);

      expect(toastError).not.toHaveBeenCalled();
    });

    it('does not toast while the connection state is not pairing', async () => {
      const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
      const { result } = renderPairing();
      await settle(result);

      publish({ tag: 'LoginFailed', value: { kind: 'Other', reason: 'Individuality: no account' } });

      expect(result.current.card.kind).toBe('connection');
      expect(toastError).not.toHaveBeenCalled();
    });
  });
});
