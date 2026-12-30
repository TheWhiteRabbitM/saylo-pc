import { type PropsWithChildren, memo } from 'react';

import { useSlot } from '@/shared/di';
import { persistentSlot } from '../di';

import { Header } from './Header';

export const AppShell = memo(({ children }: PropsWithChildren) => {
  const persistent = useSlot(persistentSlot);

  return (
    <div className="flex h-full w-full flex-col animate-in fade-in" style={{ appRegion: 'no-drag' }}>
      <Header />
      <main className="relative min-h-0 w-full grow overflow-hidden bg-chrome-bottom">{children}</main>
      {persistent}
    </div>
  );
});
