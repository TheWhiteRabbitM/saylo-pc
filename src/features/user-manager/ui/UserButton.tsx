import { useNavigate } from '@tanstack/react-router';
import { memo } from 'react';

import { Avatar, IconButton } from '@/shared/components';
import { SettingsIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { useTruapiUsername } from '@/aggregates/truapi-runtime';

export const UserButton = memo(() => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const username = useTruapiUsername();
  const label = t('feature.settings.title');

  return (
    <>
      {username ? (
        <span className="flex items-center gap-2 text-sm font-medium text-chrome-muted" data-testid={TEST_IDS.userDisplayName}>
          <Avatar size="24" label={username} />
          {username}
        </span>
      ) : null}
      <IconButton
        label={label}
        title={label}
        data-testid={TEST_IDS.userSettingsAction}
        onClick={() => void navigate({ to: '/settings' })}
      >
        <SettingsIcon />
      </IconButton>
    </>
  );
});
