import { toHex } from 'polkadot-api/utils';

// eslint-disable-next-line boundaries/dependencies -- a direct sub-path import, as in ../applier.ts
import { storeDownloadedFile } from '@/domains/chat/p2p/repository';
import { fileTransferGateway } from '../file-transfer/gateway';
import { type FileFailure, type FileRequest } from '../file-transfer/types';

type DownloadParams = FileRequest & { mimeType: string };

/**
 * Copies an attachment from the user's phone to this computer. It is never claimed from the network: a claim works
 * once, so claiming it here would take the file away from the phone.
 */
async function downloadAttachment(
  { messageId, identifier, mimeType }: DownloadParams,
  requestFile = fileTransferGateway.requestFile,
): Promise<'received' | FileFailure> {
  const result = await requestFile({ messageId, identifier });
  if (result.status !== 'received') return result.status;

  await storeDownloadedFile(messageId, {
    identifierHex: toHex(identifier),
    mimeType,
    bytes: result.bytes,
    downloadedAt: Date.now(),
  });

  return 'received';
}

export const attachmentsUseCase = { downloadAttachment };
