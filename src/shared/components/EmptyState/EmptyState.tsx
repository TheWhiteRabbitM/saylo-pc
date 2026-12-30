import { type FC, type ReactNode } from 'react';

import { cnTw } from '@/shared/utils';

type Props = {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  testId?: string;
  /** A whole empty pane: a large brand mark and title. */
  hero?: boolean;
};

export const EmptyState: FC<Props> = ({ icon, title, description, action, testId, hero = false }) => (
  <div data-testid={testId} className="flex min-h-40 flex-1 items-center justify-center px-3 py-10">
    <div className="flex flex-col items-center gap-2 text-center">
      <div
        aria-hidden
        className={cnTw('flex text-chrome-muted', hero ? 'mb-4 [&_svg]:h-24 [&_svg]:w-auto' : 'mb-1 [&_svg]:size-7')}
      >
        {icon}
      </div>
      <h3 className={cnTw('text-chrome-text', hero ? 'text-2xl font-bold tracking-[-0.02em]' : 'text-base font-semibold')}>
        {title}
      </h3>
      {description ? <p className={cnTw('text-chrome-muted', hero ? 'text-base' : 'text-sm')}>{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  </div>
);
