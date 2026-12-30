import { type ReactNode } from 'react';

import { IconButton } from '@/shared/components';
import { XIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { cnTw } from '@/shared/utils';

type Props = {
  title?: ReactNode;
  text: ReactNode;
  media?: ReactNode;
  tone?: 'default' | 'inverted';
  frame?: 'bubble' | 'composer';
  testId?: string;
  onDismiss?: VoidFunction;
};

export const QuotedMessage = ({ title, text, media, tone = 'default', frame = 'bubble', testId, onDismiss }: Props) => {
  const { t } = useTranslation();

  return (
    <div
      data-testid={testId}
      className={cnTw(
        'relative flex gap-2 overflow-hidden rounded-[0.875rem] py-2 ps-4 pe-3 before:absolute before:inset-y-0 before:start-0 before:w-1',
        frame === 'composer' && 'bg-chrome-fill',
        tone === 'default' && 'text-chrome-text before:bg-chrome-focus',
        tone === 'default' && frame === 'bubble' && 'bg-chrome-surface',
        tone === 'inverted' && 'bg-chrome-surface-nested-inverted text-chrome-on-inverted before:bg-chrome-on-inverted-muted',
      )}
    >
      {media}
      <div className="flex min-w-0 flex-1 flex-col justify-center">
        {title ? <p className="truncate text-xs font-semibold">{title}</p> : null}
        <p className="line-clamp-2 text-xs">{text}</p>
      </div>
      {onDismiss ? (
        <IconButton size="sm" label={t('common.aria.close')} onClick={onDismiss}>
          <XIcon />
        </IconButton>
      ) : null}
    </div>
  );
};
