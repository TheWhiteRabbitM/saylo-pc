import { useEffect, useRef } from 'react';

import { BlurhashCanvas, Button } from '@/shared/components';
import { DownloadIcon, FileIcon, ImageIcon, LoaderCircleIcon, MicIcon, VideoIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { cnTw, formatBytes } from '@/shared/utils';
import { type FileAttachment } from '@/domains/chat';
import { type FileFailure, useDeviceSyncStatus, useDownloadAttachment } from '@/domains/device-sync';
import { chatService } from '../../service';

type Props = {
  messageId: string;
  attachment: FileAttachment;
  fileName?: string;
  isMe: boolean;
};

const KIND_ICON = { image: ImageIcon, video: VideoIcon, audio: MicIcon, file: FileIcon };

const FAILURE_TEXT: Record<FileFailure, string> = {
  offline: 'feature.chat.attachment.offline',
  notStored: 'feature.chat.attachment.notStored',
  downloading: 'feature.chat.attachment.downloading',
  tooLarge: 'feature.chat.attachment.tooLarge',
  failed: 'feature.chat.attachment.failed',
};

/** An attachment that is still only on the phone. Small photos and voice messages are copied without asking. */
export const MediaPlaceholder = ({ messageId, attachment, fileName, isMe }: Props) => {
  const { t } = useTranslation();
  const { data: syncStatus } = useDeviceSyncStatus();
  const { run, pending, data: outcome, status } = useDownloadAttachment();
  const { identifier, meta } = attachment;
  const blurhash = meta.type === 'general' ? undefined : meta.blurhash;
  const kind = chatService.attachmentKind(meta.mimeType);
  const KindIcon = KIND_ICON[kind];
  const failure = status === 'error' ? 'failed' : outcome !== 'received' ? outcome : undefined;

  const download = () => run({ messageId, identifier, mimeType: meta.mimeType });

  const wasAsked = useRef(false);
  const isAutomatic = chatService.isDownloadedAutomatically(meta) && (syncStatus === 'syncing' || syncStatus === 'synced');
  useEffect(() => {
    if (!isAutomatic || wasAsked.current) return;
    wasAsked.current = true;
    run({ messageId, identifier, mimeType: meta.mimeType });
  }, [isAutomatic, run, messageId, identifier, meta.mimeType]);

  return (
    <div
      data-testid={TEST_IDS.chatMediaPlaceholder}
      className={cnTw(
        'relative flex w-60 max-w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-xl px-4 py-6 text-center text-sm',
        isMe ? 'bg-chrome-surface-nested-inverted text-chrome-on-inverted-muted' : 'bg-chrome-surface text-chrome-muted',
        // Over the scrim of a blurhash, in either bubble.
        blurhash && 'text-chrome-knob',
      )}
    >
      {blurhash ? (
        <div data-testid={TEST_IDS.chatMediaPlaceholderBlurhash} className="absolute inset-0" aria-hidden>
          <BlurhashCanvas hash={blurhash} className="size-full object-cover" />
          <div className="absolute inset-0 bg-chrome-scrim" />
        </div>
      ) : null}
      <span className="relative flex max-w-full flex-col items-center gap-1">
        {pending ? <LoaderCircleIcon className="size-6 animate-spin" /> : <KindIcon className="size-6" />}
        {fileName ? <span className="max-w-full truncate">{fileName}</span> : null}
        <span className="text-xs">{formatBytes(meta.fileSize)}</span>
      </span>
      {failure && !pending ? (
        <span role="status" className="relative">
          {t(FAILURE_TEXT[failure])}
        </span>
      ) : null}
      {pending || failure === 'tooLarge' ? null : (
        <span className="relative">
          <Button size="sm" icon={<DownloadIcon />} data-testid={TEST_IDS.chatAttachmentDownload} onClick={download}>
            {t('feature.chat.attachment.download')}
          </Button>
        </span>
      )}
    </div>
  );
};
