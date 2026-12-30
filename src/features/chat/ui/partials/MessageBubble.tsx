import { type MouseEvent } from 'react';

import { BlurhashCanvas, ChatBubble } from '@/shared/components';
import { CheckCheckIcon, CheckIcon, ClockIcon, SmartphoneIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type ChatMessage, type ChatMessageStatus, type MessageContent, type ReactionAggregate } from '@/domains/chat';
import { chatService } from '../../service';
import { getMessagePreview, getPlainText } from '../helpers/message';

import { AttachmentRenderer } from './AttachmentRenderer';
import { MessageText } from './MessageText';
import { QuotedMessage } from './QuotedMessage';
import { ReactionPills } from './ReactionPills';

type MessageBubbleProps = {
  message: ChatMessage;
  isMe: boolean;
  isSeen?: boolean;
  isLastInGroup?: boolean;
  quotedMessage?: ChatMessage | null;
  quotedSenderName?: string;
  reactions?: ReactionAggregate[];
  editedText?: string;
  isEdited?: boolean;
  onContextMenu?: (e: MouseEvent<HTMLDivElement>) => void;
  onToggleReaction?: (messageId: string, emoji: string) => void;
  onViewEditHistory?: VoidFunction;
};

export const StatusIcon = ({
  status,
  isSeen = false,
  className,
}: {
  status: ChatMessageStatus;
  isSeen?: boolean;
  className?: string;
}) => {
  if (status.direction === 'incoming') return null;
  // Matches the Android client: one check for sent and delivered, a double check only for Seen.
  if (isSeen) return <CheckCheckIcon className={className} />;
  switch (status.state) {
    case 'new':
      return <ClockIcon className={className} />;
    case 'sent':
    case 'delivered':
      return <CheckIcon className={className} />;
  }
};

/** The notice shown for content this app does not display, or `null` when it does. */
function phoneOnlyNotice(content: MessageContent): string | null {
  switch (content.type) {
    case 'viewOnce':
      return 'feature.chat.notice.viewOnce';
    case 'transfer':
      return 'feature.chat.notice.payment';
    case 'custom':
      return 'feature.chat.notice.unsupported';
    default:
      return null;
  }
}

export const MessageBubble = ({
  message,
  isMe,
  isSeen = false,
  isLastInGroup,
  quotedMessage,
  quotedSenderName,
  reactions = [],
  editedText,
  isEdited,
  onContextMenu,
  onToggleReaction,
  onViewEditHistory,
}: MessageBubbleProps) => {
  const { t, locale } = useTranslation();

  const notice = phoneOnlyNotice(message.content);

  const quotedAttachment = quotedMessage?.content.type === 'richText' ? quotedMessage.content.attachments?.[0] : undefined;
  // string → media thumbnail (blurhash, possibly empty); null → no media, no thumbnail box.
  const quotedBlurhash =
    quotedAttachment?.meta.type === 'image' || quotedAttachment?.meta.type === 'video'
      ? (quotedAttachment.meta.blurhash ?? '')
      : null;

  return (
    <div className="relative">
      <ChatBubble.Root
        direction={isMe ? 'outgoing' : 'incoming'}
        tail={isLastInGroup}
        testId={TEST_IDS.chatMessageBubble}
        onContextMenu={onContextMenu}
      >
        {quotedMessage ? (
          <div className="px-1 pt-1">
            <QuotedMessage
              tone={isMe ? 'inverted' : 'default'}
              title={quotedSenderName}
              text={getMessagePreview(quotedMessage, t)}
              media={
                quotedBlurhash !== null ? (
                  <div className="aspect-square shrink-0 self-stretch overflow-hidden rounded-md border border-chrome-line">
                    <BlurhashCanvas hash={quotedBlurhash} className="size-full object-cover" />
                  </div>
                ) : null
              }
            />
          </div>
        ) : null}
        {message.content.type === 'richText' && message.content.attachments && message.content.attachments.length > 0 && (
          <div className="px-3 pt-2">
            <AttachmentRenderer
              messageId={message.messageId}
              attachments={message.content.attachments}
              fileName={message.content.fileName}
              isMe={isMe}
            />
          </div>
        )}
        <ChatBubble.Body
          meta={
            <ChatBubble.Meta>
              {isEdited && (
                <button type="button" className="pressable hover:underline" onClick={onViewEditHistory}>
                  {t('feature.chat.edited')}
                </button>
              )}
              <span>{chatService.formatTime(message.timestamp, locale)}</span>
              {isMe && <StatusIcon status={message.status} isSeen={isSeen} className="size-3" />}
            </ChatBubble.Meta>
          }
        >
          {notice ? (
            <span className="flex items-center gap-2 italic">
              <SmartphoneIcon className="size-4 shrink-0" />
              {t(notice)}
            </span>
          ) : (
            <MessageText text={editedText ?? getPlainText(message.content)} />
          )}
        </ChatBubble.Body>
      </ChatBubble.Root>
      {reactions.length > 0 && (
        <div className="absolute start-3 -bottom-6">
          <ReactionPills reactions={reactions} onToggleReaction={emoji => onToggleReaction?.(message.messageId, emoji)} />
        </div>
      )}
    </div>
  );
};

type ChatEventItemProps = {
  text: string;
};

export const ChatEventItem = ({ text }: ChatEventItemProps) => (
  <div className="relative flex w-full items-center justify-center py-2">
    <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-chrome-ring" />
    <span className="relative rounded-full bg-chrome-bottom px-3 py-1 text-center text-xs font-medium text-chrome-muted">
      {text}
    </span>
  </div>
);

type DateSeparatorProps = {
  text: string;
};

export const DateSeparator = ({ text }: DateSeparatorProps) => (
  <div data-testid={TEST_IDS.chatDateSeparator} className="flex w-full items-center justify-center py-2">
    <span className="rounded-xl bg-chrome-surface px-3 py-1 text-center text-xs font-semibold text-chrome-muted">{text}</span>
  </div>
);
