import { EmptyState } from '@/shared/components';
import { MessagesSquareIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { type ChatSession } from '@/domains/chat';
import { useSortedSessions } from '../../hooks/useSortedSessions';

import { ChatItem } from './ChatItem';

type Props = {
  sessions: ChatSession[];
  selected: ChatSession | null;
  onSelect: (session: ChatSession) => void;
};

export const RoomList = ({ sessions, selected, onSelect }: Props) => {
  const { t } = useTranslation();
  const sortedSessions = useSortedSessions(sessions);

  if (sessions.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          icon={<MessagesSquareIcon />}
          title={t('feature.chat.noChatsYet')}
          description={t('feature.chat.yourChatsWillAppear')}
        />
      </div>
    );
  }

  return (
    <>
      {sortedSessions.map(session => (
        <ChatItem
          key={session.sessionId}
          session={session}
          isSelected={selected?.sessionId === session.sessionId}
          onClick={() => onSelect(session)}
        />
      ))}
    </>
  );
};
