import { useEffect, useState } from 'react';

import { Button, IconButton } from '@/shared/components';
import { ImageIcon, LoaderCircleIcon, XIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';
import { formatBytes } from '@/shared/utils';
import { type PhotoUploadStage } from '@/domains/chat';
import { type PhotoDraft, type PhotoDraftProblem } from '../../state/photoDrafts';

type Props = {
  draft: PhotoDraft;
  onCancel: VoidFunction;
  onRemove: VoidFunction;
};

const STAGE_TEXT: Record<PhotoUploadStage, string> = {
  preparing: 'feature.chat.photo.preparing',
  phone: 'feature.chat.photo.waitingForPhone',
  uploading: 'feature.chat.photo.uploading',
};

const PROBLEM_TEXT: Record<PhotoDraftProblem, string> = {
  oneAtATime: 'feature.chat.photo.oneAtATime',
  notAnImage: 'feature.chat.photo.notAnImage',
  tooLarge: 'feature.chat.photo.tooLarge',
  declined: 'feature.chat.photo.declined',
  noAllowance: 'feature.chat.photo.noAllowance',
  phoneUnavailable: 'feature.chat.photo.phoneUnavailable',
  network: 'feature.chat.photo.network',
  sendFailed: 'feature.chat.photo.sendFailed',
};

/** The photo waiting in the composer, and what is happening to it. */
export const PhotoPreview = ({ draft, onCancel, onRemove }: Props) => {
  const { t } = useTranslation();
  const { photo, stage, problem } = draft;
  const [url, setUrl] = useState<Nullable<string>>(null);

  useEffect(() => {
    if (!photo) return;
    const objectUrl = URL.createObjectURL(new Blob([new Uint8Array(photo.bytes)], { type: photo.mimeType }));
    setUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
      setUrl(null);
    };
  }, [photo]);

  return (
    <div data-testid={TEST_IDS.chatPhotoPreview} className="flex items-center gap-3 px-3 pt-3">
      <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-chrome-fill text-chrome-muted">
        {url ? (
          <img src={url} alt={t('feature.chat.preview.photo')} className="size-full object-cover" />
        ) : (
          <ImageIcon className="size-6" />
        )}
      </div>
      <div role="status" className="flex min-w-0 flex-1 flex-col text-sm text-chrome-muted">
        {stage ? (
          <span className="flex items-center gap-2">
            <LoaderCircleIcon className="size-4 shrink-0 animate-spin" />
            {t(STAGE_TEXT[stage])}
          </span>
        ) : problem ? (
          <span className="text-chrome-err-text">{t(PROBLEM_TEXT[problem])}</span>
        ) : photo ? (
          formatBytes(photo.bytes.length)
        ) : null}
      </div>
      {stage && stage !== 'preparing' ? (
        <Button size="sm" onClick={onCancel}>
          {t('feature.chat.photo.cancel')}
        </Button>
      ) : (
        <IconButton size="sm" label={t('feature.chat.photo.remove')} onClick={onRemove}>
          <XIcon />
        </IconButton>
      )}
    </div>
  );
};
