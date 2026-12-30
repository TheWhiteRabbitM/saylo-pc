import { useMemo } from 'react';

import { TEST_IDS } from '@/shared/test-ids';
import { chatService } from '../../service';

type MessageTextProps = {
  text: string;
};

/** A message body whose https links open in the system browser. */
export const MessageText = ({ text }: MessageTextProps) => {
  const segments = useMemo(() => chatService.toMessageSegments(text), [text]);

  return segments.map((segment, index) =>
    segment.type === 'text' ? (
      segment.text
    ) : (
      <a
        // eslint-disable-next-line react/no-array-index-key -- positional segments of one static string
        key={index}
        href={segment.href}
        target="_blank"
        rel="noopener noreferrer"
        data-testid={TEST_IDS.chatMessageLink}
        className="cursor-pointer underline underline-offset-2"
      >
        {segment.text}
      </a>
    ),
  );
};
