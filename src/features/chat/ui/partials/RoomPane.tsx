import { type FC, type PropsWithChildren } from 'react';

import { cnTw } from '@/shared/utils';

type Props = PropsWithChildren<{
  /** `list`: the column of chats, a shade above the conversation. */
  tone?: 'list' | 'room';
}>;

export const RoomPane: FC<Props> = ({ tone = 'room', children }) => (
  <div
    className={cnTw('flex min-w-0 flex-1 flex-col overflow-hidden', tone === 'list' ? 'bg-chrome-surface' : 'bg-chrome-bottom')}
  >
    {children}
  </div>
);
