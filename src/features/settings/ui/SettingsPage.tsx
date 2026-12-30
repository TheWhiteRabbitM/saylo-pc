import { Outlet, useNavigate } from '@tanstack/react-router';
import { memo } from 'react';

import { Sidebar, SurfaceHeader } from '@/shared/components';
import { Slot } from '@/shared/di';
import { useTranslation } from '@/shared/translation';
import { settingsAccountNavSlot, settingsPreferencesNavSlot } from '../slots';

export const SettingsPage = memo(() => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <div className="flex size-full h-full">
      <aside className="flex w-72 shrink-0 flex-col overflow-hidden bg-chrome-surface">
        <div className="flex min-h-0 flex-1 scroll-below-header-12 flex-col overflow-y-auto">
          <SurfaceHeader.Root inset="bar" sticky>
            <SurfaceHeader.BackButton onClick={() => navigate({ to: '/chat/{-$chatId}', params: { chatId: undefined } })} />
            <SurfaceHeader.Title>{t('feature.settings.title')}</SurfaceHeader.Title>
          </SurfaceHeader.Root>
          <div className="p-2">
            <Sidebar.Group title={t('feature.settings.group.preferences')}>
              <Slot id={settingsPreferencesNavSlot} />
            </Sidebar.Group>
            <Sidebar.Group title={t('feature.settings.group.account')}>
              <Slot id={settingsAccountNavSlot} />
            </Sidebar.Group>
          </div>
        </div>
      </aside>
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-chrome-bottom">
        <Outlet />
      </div>
    </div>
  );
});

SettingsPage.displayName = 'SettingsPage';
