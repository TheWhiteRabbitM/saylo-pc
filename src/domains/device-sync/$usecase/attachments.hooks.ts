import { useAction } from '@/shared/hooks';

import { attachmentsUseCase } from './attachments';

type DownloadParams = Parameters<typeof attachmentsUseCase.downloadAttachment>[0];

export const useDownloadAttachment = () => {
  return useAction((params: DownloadParams) => attachmentsUseCase.downloadAttachment(params));
};
