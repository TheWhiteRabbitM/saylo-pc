import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useObservable } from 'react-rx';
import { of } from 'rxjs';

import { Avatar, Button, DropdownMenu, IconButton, SurfaceHeader } from '@/shared/components';
import { Slot } from '@/shared/di';
import { BanIcon, EllipsisIcon, LogOutIcon, SearchIcon, ShieldOffIcon, TimerIcon } from '@/shared/icons';
import { useRxState } from '@/shared/rxstate';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { type ChatMessage, type ChatSession, type MessageContent, chatMessageService } from '@/domains/chat';
import { useTruapiUsername } from '@/aggregates/truapi-runtime';
import { chatRoomBannerSlot, chatRoomHeaderActionsSlot } from '../../di';
import { chatService } from '../../service';
import { photoDrafts } from '../../state/photoDrafts';
import { deriveLatestEdits, getMessagePreview, getPlainText } from '../helpers/message';

import { ChatSearchBar } from './ChatSearchBar';
import { ChatSearchResults } from './ChatSearchResults';
import { MessageFlow } from './MessageFlow';
import { MessageInput } from './MessageInput';
import { PhotoDropZone } from './PhotoDropZone';
import { PhotoPreview } from './PhotoPreview';
import { RoomPane } from './RoomPane';

type ChatConversationViewProps = {
  session: ChatSession;
  // Set when opened from a global "Messages" hit: pre-fills in-room search and activates the matched result.
  initialSearch?: { query: string; messageId: string };
  onDeleted?: VoidFunction;
};

export const Room = ({ session, initialSearch, onDeleted }: ChatConversationViewProps) => {
  const { t, locale } = useTranslation();

  const rawSessionName = useObservable(session.name, '');
  const sessionName = chatService.formatPeerName(rawSessionName, session.roomId);
  const username = useTruapiUsername();
  const blockedStream = useMemo(() => session.isBlocked ?? of(false), [session.isBlocked]);
  const isBlocked = useObservable(blockedStream, false);
  const expireAfterStream = useMemo(() => session.expireAfter ?? of(0), [session.expireAfter]);
  const expireAfter = useObservable(expireAfterStream, 0);
  const canBlock = typeof session.setBlocked === 'function';

  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<{ messageId: string; text: string } | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [resultIndex, setResultIndex] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { sessionId } = session;
  const [drafts] = useRxState(photoDrafts.drafts$);
  const photoDraft = drafts[sessionId];
  // The text a photo was sent with, when the room is reopened before the photo went out.
  const [restoredCaption, setRestoredCaption] = useState(photoDraft?.caption);
  const wasSendingPhoto = useRef(false);
  useEffect(() => {
    if (wasSendingPhoto.current && !photoDraft) setRestoredCaption(undefined);
    wasSendingPhoto.current = Boolean(photoDraft?.stage);
  }, [photoDraft]);

  const messages = useObservable(session.messages, []);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    const latestEdits = deriveLatestEdits(messages);
    return messages
      .filter(m => chatMessageService.isStandaloneMessage(m.content))
      .filter(m => {
        const text = (latestEdits.get(m.messageId)?.text ?? getPlainText(m.content)).toLowerCase();
        return text.length > 0 && text.includes(query);
      })
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [messages, searchQuery]);

  useEffect(() => {
    setResultIndex(0);
  }, [searchQuery]);

  useEffect(() => {
    inputRef.current?.focus();
    setSearchOpen(false);
    setSearchQuery('');
  }, [session.sessionId]);

  // Runs after the session-change reset above, so it wins and leaves the search open.
  useEffect(() => {
    if (!initialSearch) return;
    setSearchOpen(true);
    setSearchQuery(initialSearch.query);
  }, [initialSearch]);

  // Activate the matched result only ONCE per jump: `searchResults` gets a fresh array reference on every
  // `session.messages` emission, so without this guard it would keep clobbering manual nav or a retyped query.
  const appliedJumpIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!initialSearch) {
      appliedJumpIdRef.current = null;

      return;
    }
    if (appliedJumpIdRef.current === initialSearch.messageId) return;
    const idx = searchResults.findIndex(m => m.messageId === initialSearch.messageId);
    if (idx >= 0) {
      setResultIndex(idx);
      appliedJumpIdRef.current = initialSearch.messageId;
    }
  }, [initialSearch, searchResults]);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  const handleOpenSearch = useCallback(() => {
    setSearchOpen(true);
  }, []);

  const handleCloseSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery('');
  }, []);

  const handlePrevResult = useCallback(() => {
    if (searchResults.length === 0) return;
    setResultIndex(i => (i - 1 + searchResults.length) % searchResults.length);
  }, [searchResults.length]);

  const handleNextResult = useCallback(() => {
    if (searchResults.length === 0) return;
    setResultIndex(i => (i + 1) % searchResults.length);
  }, [searchResults.length]);

  const handleSelectResult = useCallback(
    (message: ChatMessage) => {
      const idx = searchResults.findIndex(m => m.messageId === message.messageId);
      if (idx >= 0) setResultIndex(idx);
    },
    [searchResults],
  );

  const activeResultId = searchResults[resultIndex]?.messageId ?? null;
  const showResults = searchOpen && searchQuery.trim().length > 0;

  const handleReply = useCallback((message: ChatMessage) => {
    setEditingMessage(null);
    setReplyingTo(message);
    inputRef.current?.focus();
  }, []);

  const handleCancelReply = useCallback(() => {
    setReplyingTo(null);
  }, []);

  const handleEdit = useCallback((_message: ChatMessage, displayText: string) => {
    setReplyingTo(null);
    setEditingMessage({ messageId: _message.messageId, text: displayText });
    inputRef.current?.focus();
  }, []);

  const handleCancelEdit = useCallback(() => {
    setEditingMessage(null);
  }, []);

  const handlePhotoFiles = useCallback(
    (files: File[]) => {
      setReplyingTo(null);
      setSendError(null);
      void photoDrafts.addPhoto(sessionId, files);
      inputRef.current?.focus();
    },
    [sessionId],
  );
  const canSendPhoto = !isBlocked && !editingMessage;
  // A reply carries only text, so the photo waits until the reply is sent or dismissed.
  const shownPhoto = canSendPhoto && !replyingTo ? photoDraft : undefined;
  const hasPhoto = Boolean(shownPhoto?.photo);

  const handleDelete = useCallback(async () => {
    await session.deleteSession();
    onDeleted?.();
  }, [session, onDeleted]);

  const handleToggleBlocked = useCallback(async () => {
    if (!session.setBlocked) return;
    await session.setBlocked(!isBlocked);
  }, [session, isBlocked]);

  const handleSendMessage = useCallback(
    async (messageText: string) => {
      const trimmed = messageText.trim();
      if (hasPhoto) {
        setSendError(null);
        await photoDrafts.sendPhoto(session, trimmed);

        return;
      }
      if (trimmed.length === 0) return;

      setSendError(null);

      if (editingMessage) {
        setEditingMessage(null);

        const message: MessageContent = {
          type: 'edit',
          messageId: editingMessage.messageId,
          newContent: { type: 'richText', text: trimmed },
        };

        try {
          await session.sendMessage(message);
        } catch (e) {
          console.error('[chat] Failed to send edit:', e);
          setSendError(t('feature.chat.sendFailed'));
          // Rethrow so MessageInput keeps the draft (it clears only on success).
          throw e;
        }

        return;
      }

      setReplyingTo(null);

      const content: MessageContent = { type: 'text', text: trimmed };
      const message: MessageContent = replyingTo ? { type: 'reply', messageId: replyingTo.messageId, content } : content;

      try {
        await session.sendMessage(message);
      } catch (e) {
        console.error('[chat] Failed to send message:', e);
        setSendError(t('feature.chat.sendFailed'));
        // Rethrow so MessageInput keeps the draft (it clears only on success) —
        // a MessageTooLarge rejection already deleted the optimistic row, so a
        // cleared input would lose the user's text entirely.
        throw e;
      }
    },
    [session, replyingTo, editingMessage, hasPhoto, t],
  );

  const header = (
    <SurfaceHeader.Root inset="bar" sticky={!searchOpen}>
      <SurfaceHeader.Icon>
        <Avatar label={sessionName} account={session.roomId} size="36" />
      </SurfaceHeader.Icon>
      <SurfaceHeader.Title>{sessionName}</SurfaceHeader.Title>
      <SurfaceHeader.Trailing>
        <Slot id={chatRoomHeaderActionsSlot} props={{ session }} />
        <IconButton label={t('feature.chat.search')} onClick={handleOpenSearch}>
          <SearchIcon />
        </IconButton>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <IconButton data-testid={TEST_IDS.chatRoomHeaderMenuTrigger} label={t('feature.chat.roomActions')}>
              <EllipsisIcon />
            </IconButton>
          </DropdownMenu.Trigger>
          <DropdownMenu.Content align="end">
            {canBlock && (
              <DropdownMenu.Item onClick={handleToggleBlocked}>
                {isBlocked ? <ShieldOffIcon /> : <BanIcon />}
                {isBlocked ? t('feature.chat.unblockUser') : t('feature.chat.blockUser')}
              </DropdownMenu.Item>
            )}
            <DropdownMenu.Item data-testid={TEST_IDS.chatRoomHeaderMenuDelete} variant="danger" onClick={handleDelete}>
              <LogOutIcon />
              {t('feature.chat.leaveChat')}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Root>
      </SurfaceHeader.Trailing>
    </SurfaceHeader.Root>
  );

  return (
    <PhotoDropZone onFiles={canSendPhoto ? handlePhotoFiles : undefined}>
      <RoomPane>
        <Slot id={chatRoomBannerSlot} props={{ session }} />
        {searchOpen && (
          <>
            {header}
            <ChatSearchBar
              query={searchQuery}
              inputRef={searchInputRef}
              resultCount={searchResults.length}
              resultIndex={resultIndex}
              onQueryChange={setSearchQuery}
              onPrev={handlePrevResult}
              onNext={handleNextResult}
              onClose={handleCloseSearch}
            />
          </>
        )}

        {showResults ? (
          <ChatSearchResults
            query={searchQuery}
            results={searchResults}
            activeMessageId={activeResultId}
            peerName={sessionName}
            currentUserName={username}
            onSelect={handleSelectResult}
          />
        ) : (
          <MessageFlow session={session} header={searchOpen ? undefined : header} onReply={handleReply} onEdit={handleEdit} />
        )}

        <div className="shrink-0">
          {isBlocked ? (
            <div className="flex items-center justify-between gap-3 p-3">
              <p className="text-sm text-chrome-muted">{t('feature.chat.blockedNotice', { name: sessionName })}</p>
              <Button variant="ghost" size="sm" onClick={handleToggleBlocked}>
                {t('feature.chat.unblock')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-2 p-2">
              {expireAfter > 0 && (
                <p className="flex items-center gap-1 px-1 text-xs text-chrome-muted">
                  <TimerIcon className="size-3 shrink-0" />
                  {t('feature.chat.disappearing', { duration: chatService.formatTimer(expireAfter, locale) })}
                </p>
              )}
              {sendError && <p className="px-1 text-xs text-chrome-err-text">{sendError}</p>}
              <MessageInput
                ref={inputRef}
                initialText={editingMessage?.text ?? restoredCaption}
                preview={
                  replyingTo
                    ? {
                        testId: TEST_IDS.chatReplyComposer,
                        title:
                          replyingTo.status.direction === 'outgoing'
                            ? t('feature.chat.replyToYourself')
                            : t('feature.chat.replyTo', { name: sessionName }),
                        text: getMessagePreview(replyingTo, t),
                        onClose: handleCancelReply,
                      }
                    : editingMessage
                      ? {
                          testId: TEST_IDS.chatEditComposer,
                          title: t('feature.chat.editingMessage'),
                          text: editingMessage.text,
                          onClose: handleCancelEdit,
                        }
                      : undefined
                }
                photo={
                  canSendPhoto
                    ? {
                        preview: shownPhoto && (
                          <PhotoPreview
                            draft={shownPhoto}
                            onCancel={() => photoDrafts.cancelSending(sessionId)}
                            onRemove={() => photoDrafts.removePhoto(sessionId)}
                          />
                        ),
                        isReady: hasPhoto,
                        isBusy: Boolean(shownPhoto?.stage),
                        onFiles: handlePhotoFiles,
                      }
                    : undefined
                }
                submitAction={handleSendMessage}
              />
            </div>
          )}
        </div>
      </RoomPane>
    </PhotoDropZone>
  );
};
