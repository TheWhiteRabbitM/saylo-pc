import { Navigate, Outlet, createFileRoute, useRouterState } from '@tanstack/react-router';

import { ConfirmationProvider } from '@/shared/components';
import { useScrollLockGuard } from '@/shared/hooks';
import { P2PChatBinding } from '@/aggregates/p2p-chat';
import { useLoggingOut, useTruapiAuthState } from '@/aggregates/truapi-runtime';
import { AppShell } from '@/features/app-shell';

import { PageLoadingState } from '@/PageLoadingState';
import { bootstrap } from '@/bootstrap';

const AppLayout = () => {
  const { location } = useRouterState();
  const loggingOut = useLoggingOut();
  const authState = useTruapiAuthState();
  const isOnboarding = location.pathname === '/onboarding';

  useScrollLockGuard();

  // Cover the whole logout teardown with the same splash the boot uses. Returning it
  // in place of the shell means the async wipe's signed-out renders and the hash-reset
  // to onboarding never reach the screen — the reload replaces this splash outright.
  if (loggingOut) {
    return <PageLoadingState />;
  }

  if (isOnboarding) {
    return <Outlet />;
  }

  // A reload keeps the last hash, so a signed-out start can land on a chat or settings URL.
  if (authState?.tag === 'Disconnected') {
    return <Navigate to="/onboarding" />;
  }

  return (
    <ConfirmationProvider>
      <P2PChatBinding />
      <AppShell>
        <Outlet />
      </AppShell>
    </ConfirmationProvider>
  );
};

/**
 * Pathless layout (`_app`) wrapping the whole main app. Its loader runs
 * `bootstrap()` (so bootstrap is scoped to the app, not the sibling `/call`
 * route), and its component holds the main-app provider shell.
 */
export const Route = createFileRoute('/_app')({
  loader: () => bootstrap(),
  pendingComponent: PageLoadingState,
  component: AppLayout,
});
