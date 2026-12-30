import { useNavigate } from '@tanstack/react-router';

import { LoadingScreen } from '@/shared/components';
import { usePairing } from '../hooks/usePairing';

import { OnboardingLayout } from './OnboardingLayout';
import { PairingCard } from './PairingCard';
import { SignInStep } from './SignInStep';

export const OnboardingScreen = () => {
  const navigate = useNavigate();
  const pairing = usePairing({
    onConnected: () => void navigate({ to: '/chat/{-$chatId}', params: { chatId: undefined } }),
  });

  if (pairing.bootReconnecting) {
    return <LoadingScreen />;
  }

  return (
    <OnboardingLayout pane={<PairingCard card={pairing.card} onRetry={pairing.retry} />}>
      <SignInStep />
    </OnboardingLayout>
  );
};
