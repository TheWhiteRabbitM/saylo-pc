import { useEffect, useState } from 'react';

import { DownloadIcon, FileIcon } from '@/shared/icons';
import { useTranslation } from '@/shared/translation';
import { formatBytes } from '@/shared/utils';
import { chatService } from '../../service';

type Props = {
  bytes: Uint8Array;
  mimeType: string;
  fileName?: string;
};

/** A file this computer already has: shown or played in place when its kind allows it, and always savable. */
export const AttachmentFile = ({ bytes, mimeType, fileName }: Props) => {
  const { t } = useTranslation();
  const [url, setUrl] = useState<Nullable<string>>(null);
  const kind = chatService.attachmentKind(mimeType);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: kind === 'file' ? undefined : mimeType }));
    setUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [bytes, kind, mimeType]);

  if (!url) return null;

  const name = fileName ?? chatService.defaultFileName(mimeType);

  return (
    <div className="flex w-72 max-w-full flex-col gap-2">
      {kind === 'image' ? (
        <img src={url} alt={fileName ?? t('feature.chat.preview.photo')} className="max-h-96 rounded-xl object-contain" />
      ) : null}
      {kind === 'video' ? <video src={url} controls className="max-h-96 rounded-xl" /> : null}
      {kind === 'audio' ? <audio src={url} controls className="w-full" /> : null}
      <a href={url} download={name} className="flex h-control-sm pressable items-center gap-2 text-sm hover:underline">
        {kind === 'file' ? <FileIcon className="size-4 shrink-0" /> : <DownloadIcon className="size-4 shrink-0" />}
        <span className="truncate">{kind === 'file' ? name : t('feature.chat.attachment.save')}</span>
        <span className="shrink-0 text-xs opacity-70">{formatBytes(bytes.length)}</span>
      </a>
    </div>
  );
};
