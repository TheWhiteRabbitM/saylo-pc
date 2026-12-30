import { type ReactNode, useMemo } from 'react';
import { useObservable } from 'react-rx';
import { map } from 'rxjs';

import { Avatar, ContextMenu, List } from '@/shared/components';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type ChatSession } from '@/domains/chat';
import { useLastMessagePreview } from '../../hooks/useLastMessagePreview';
import { chatService } from '../../service';

import { PreviewIcon } from './PreviewIcon';
import { UnreadCount } from './UnreadCount';

type ChatItemProps = {
  session: ChatSession;
  isSelected?: boolean;
  onClick?: VoidFunction;
  // The rows of the row's context menu, as `ContextMenu.Item`s. Absent, the row has no context menu.
  contextActions?: ReactNode;
};

export const ChatItem = ({ session, isSelected, onClick, contextActions }: ChatItemProps) => {
  const { t, locale } = useTranslation();
  const rawName = useObservable(session.name, '');
  const name = chatService.formatPeerName(rawName, session.roomId);
  const lastMessage = useObservable(session.lastMessage, null);
  const unreadCount = useObservable(session.unreadCount, 0);
  const { text: previewText, icon: previewIcon } = useLastMessagePreview(session);

  const hasUnreadReaction$ = useMemo(
    () =>
      session.messages.pipe(
        map(msgs =>
          msgs.some(
            m =>
              (m.content.type === 'reacted' || m.content.type === 'reactionRemoved') &&
              m.status.direction === 'incoming' &&
              m.status.state === 'new',
          ),
        ),
      ),
    [session.messages],
  );
  const hasUnreadReaction = useObservable(hasUnreadReaction$, false);

  const row = (
    <List.Item selected={isSelected} testId={TEST_IDS.chatRoomItem} onClick={onClick}>
      <List.Icon>
        <Avatar label={name} account={session.roomId} size="44" />
      </List.Icon>
      <List.Label>{name}</List.Label>
      {lastMessage ? (
        <List.Description>
          <span>
            <PreviewIcon kind={previewIcon} />
            {previewText}
          </span>
        </List.Description>
      ) : null}
      {lastMessage || unreadCount > 0 || hasUnreadReaction ? (
        <List.Meta>
          <span className="flex flex-col items-end gap-1">
            {lastMessage ? <span>{chatService.formatChatListTime(lastMessage.timestamp, locale)}</span> : null}
            <UnreadCount count={unreadCount} reaction={hasUnreadReaction} />
          </span>
        </List.Meta>
      ) : null}
    </List.Item>
  );

  if (contextActions == null) return row;

  return (
    <ContextMenu.Root>
      {/* List.Item takes no trigger props, so the trigger is its own element;
          display: contents keeps it out of the layout and the menu opens at the pointer. */}
      <ContextMenu.Trigger asChild>
        <div className="contents">{row}</div>
      </ContextMenu.Trigger>
      <ContextMenu.Content aria-label={t('feature.chat.roomActions')}>{contextActions}</ContextMenu.Content>
    </ContextMenu.Root>
  );
};
