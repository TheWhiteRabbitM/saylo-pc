import { toHex } from 'polkadot-api/utils';

import { type FileAttachment } from '@/domains/chat';
import { useDownloadedFile } from '@/domains/device-sync';

import { AttachmentFile } from './AttachmentFile';
import { MediaPlaceholder } from './MediaPlaceholder';

type AttachmentRendererProps = {
  messageId: string;
  attachments: FileAttachment[];
  fileName?: string;
  isMe: boolean;
};

type AttachmentProps = {
  messageId: string;
  attachment: FileAttachment;
  identifierHex: string;
  fileName?: string;
  isMe: boolean;
};

const Attachment = ({ messageId, attachment, identifierHex, fileName, isMe }: AttachmentProps) => {
  const { data: file } = useDownloadedFile(identifierHex);

  return file ? (
    <AttachmentFile bytes={file.bytes} mimeType={attachment.meta.mimeType} fileName={fileName} />
  ) : (
    <MediaPlaceholder messageId={messageId} attachment={attachment} fileName={fileName} isMe={isMe} />
  );
};

export const AttachmentRenderer = ({ messageId, attachments, fileName, isMe }: AttachmentRendererProps) => {
  return (
    <div className="flex flex-col gap-1">
      {attachments.map(attachment => {
        const identifierHex = toHex(attachment.identifier);

        return (
          <Attachment
            key={identifierHex}
            messageId={messageId}
            attachment={attachment}
            identifierHex={identifierHex}
            fileName={fileName}
            isMe={isMe}
          />
        );
      })}
    </div>
  );
};
