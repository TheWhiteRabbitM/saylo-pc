import { useCallback, useEffect, useRef, useState } from 'react';

import { toast } from '@/shared/components';
import { useLooseRef } from '@/shared/hooks';
import { useTranslation } from '@/shared/translation';
import { truapiRuntimeUseCase, useTruapiAuthState } from '@/aggregates/truapi-runtime';
import { onboardingService } from '../service';
import { type PairingCardState } from '../types';

import { useOnboardingConnection } from './useOnboardingConnection';

type Params = {
  onConnected: VoidFunction;
};

type Pairing = {
  bootReconnecting: boolean;
  card: PairingCardState;
  retry: VoidFunction;
};

export const usePairing = ({ onConnected }: Params): Pairing => {
  const { t } = useTranslation();
  const authState = useTruapiAuthState();
  const connectionState = useOnboardingConnection();
  const getOnConnected = useLooseRef(onConnected);

  // `sawPairing` tells a real new pairing (which reaches `Pairing`) from the silent boot
  // reconnect of an already-paired session.
  const [sawPairing, setSawPairing] = useState(false);
  useEffect(() => {
    if (authState?.tag === 'Pairing') setSawPairing(true);
  }, [authState?.tag]);

  // The core stays `Disconnected` until `Pairing` arrives, so the tag alone cannot tell a
  // request in flight from none: the effect running again meanwhile would send a second
  // request and strand the deeplink of the first.
  const loginRequested = useRef(false);
  const [hasRequestFailed, setRequestFailed] = useState(false);
  const startLogin = useCallback((failureLabel: string) => {
    loginRequested.current = true;
    setRequestFailed(false);
    void truapiRuntimeUseCase.requestLogin().catch((error: unknown) => {
      loginRequested.current = false;
      setRequestFailed(true);
      console.error(failureLabel, error);
    });
  }, []);
  useEffect(() => {
    if (authState?.tag !== 'Disconnected') {
      loginRequested.current = false;

      return;
    }
    if (loginRequested.current) return;

    startLogin('[truapi] login request failed');
  }, [authState?.tag, startLogin]);

  const card = onboardingService.pairingCardState(connectionState, authState, hasRequestFailed);

  const genericErrorReason = card.kind === 'error' && card.error === 'generic' ? card.reason : null;
  const getT = useLooseRef(t);
  useEffect(() => {
    if (genericErrorReason === null) return;

    toast.error({ title: getT()('feature.onboarding.errorTitle') });
  }, [genericErrorReason, getT]);

  useEffect(() => {
    if (authState?.tag === 'Connected') getOnConnected()();
  }, [authState?.tag, getOnConnected]);

  // The core owns the device identity and mints fresh pairing material per attempt, so a
  // retry is just another login.
  const retry = useCallback(() => startLogin('[truapi] login retry failed'), [startLogin]);

  return {
    bootReconnecting: onboardingService.isBootReconnecting(connectionState, authState, sawPairing),
    card,
    retry,
  };
};
