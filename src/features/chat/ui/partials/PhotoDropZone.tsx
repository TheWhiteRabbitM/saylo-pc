import { type DragEvent, type PropsWithChildren, useRef, useState } from 'react';

import { useTranslation } from '@/shared/translation';

type Props = PropsWithChildren<{
  /** Absent while a photo cannot be added; a drop then does nothing. */
  onFiles?: (files: File[]) => void;
}>;

/** Lets a photo be dropped anywhere on a conversation. */
export const PhotoDropZone = ({ onFiles, children }: Props) => {
  const { t } = useTranslation();
  const [isOver, setIsOver] = useState(false);
  // Entering a child fires before leaving its parent, so the drag is over only when every enter has its leave.
  const depth = useRef(0);

  const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes('Files');

  const handleEnter = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    depth.current += 1;
    setIsOver(true);
  };

  const handleLeave = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) setIsOver(false);
  };

  const handleDrop = (event: DragEvent) => {
    depth.current = 0;
    setIsOver(false);
    if (!hasFiles(event)) return;
    event.preventDefault();
    const files = [...event.dataTransfer.files];
    if (files.length > 0) onFiles?.(files);
  };

  return (
    <div
      className="relative flex min-w-111 flex-1"
      onDragEnter={handleEnter}
      onDragLeave={handleLeave}
      onDragOver={event => {
        if (hasFiles(event)) event.preventDefault();
      }}
      onDrop={handleDrop}
    >
      {children}
      {isOver && onFiles ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-chrome-scrim text-lg font-semibold text-chrome-knob">
          {t('feature.chat.photo.drop')}
        </div>
      ) : null}
    </div>
  );
};
