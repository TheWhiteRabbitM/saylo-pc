import { Link } from '@tanstack/react-router';
import { memo } from 'react';

import { LogoIcon } from '@/shared/assets';
import { Slot } from '@/shared/di';
import { useTranslation } from '@/shared/translation';
import { topBarTrailingSlot } from '../di';

export const Header = memo(() => {
  const { t } = useTranslation();

  return (
    <header
      className="flex h-12 w-full shrink-0 items-center justify-between bg-chrome-surface ps-4 pe-2 text-chrome-text"
      style={{ appRegion: 'drag' }}
    >
      <Link
        to="/chat/{-$chatId}"
        params={{ chatId: undefined }}
        aria-label={t('feature.appShell.openChats')}
        className="flex pressable items-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chrome-focus"
        style={{ appRegion: 'no-drag' }}
      >
        <LogoIcon aria-hidden className="h-7 w-auto" />
      </Link>
      <div className="flex items-center gap-1" style={{ appRegion: 'no-drag' }}>
        <Slot id={topBarTrailingSlot} />
      </div>
    </header>
  );
});
