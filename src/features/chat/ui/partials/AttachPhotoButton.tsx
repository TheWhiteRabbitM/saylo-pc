import { useRef } from 'react';

import { IconButton } from '@/shared/components';
import { ImageIcon } from '@/shared/icons';
import { TEST_IDS } from '@/shared/test-ids';
import { useTranslation } from '@/shared/translation';

type Props = {
  disabled: boolean;
  onFiles: (files: File[]) => void;
};

export const AttachPhotoButton = ({ disabled, onFiles }: Props) => {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        hidden
        type="file"
        accept="image/*"
        data-testid={TEST_IDS.chatPhotoInput}
        onChange={event => {
          onFiles([...(event.target.files ?? [])]);
          // Without this, choosing the same file again fires no event.
          event.target.value = '';
        }}
      />
      <IconButton
        label={t('feature.chat.photo.attach')}
        data-testid={TEST_IDS.chatPhotoButton}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        <ImageIcon />
      </IconButton>
    </>
  );
};
