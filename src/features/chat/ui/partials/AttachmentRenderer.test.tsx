// @vitest-environment happy-dom

import { fireEvent, render, screen } from '@testing-library/react';
import { toHex } from 'polkadot-api/utils';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TEST_IDS } from '@/shared/test-ids';
import { TranslationProvider } from '@/shared/translation';
import { type FileAttachment } from '@/domains/chat';
import { deviceSyncStatusResource } from '@/domains/device-sync';
/* eslint-disable boundaries/dependencies -- the wire and the stored file are the seams a test replaces */
import { fileTransferGateway } from '@/domains/device-sync/file-transfer/gateway';
import { downloadedFileResource } from '@/domains/device-sync/file-transfer/resource';
/* eslint-enable boundaries/dependencies */

import { AttachmentRenderer } from './AttachmentRenderer';

const attachment = (meta: FileAttachment['meta']): FileAttachment => ({
  identifier: new Uint8Array([1, 2, 3]),
  claimTicket: new Uint8Array([4]),
  meta,
});
const pdf = attachment({ type: 'general', mimeType: 'application/pdf', fileSize: 2048 });
const photo = attachment({ type: 'image', mimeType: 'image/png', fileSize: 1000, width: 100, height: 80 });

const requestFile = vi.spyOn(fileTransferGateway, 'requestFile');

const renderOne = (item: FileAttachment, fileName?: string) =>
  render(
    <TranslationProvider>
      <AttachmentRenderer messageId="m1" attachments={[item]} fileName={fileName} isMe={false} />
    </TranslationProvider>,
  );

afterEach(() => requestFile.mockReset());

describe('AttachmentRenderer', () => {
  it('asks the phone for a file only when told to, and says what to do when the phone is away', async () => {
    requestFile.mockResolvedValue({ status: 'offline' });
    deviceSyncStatusResource.instead(() => of('synced'));
    renderOne(pdf, 'bill.pdf');

    const button = await screen.findByTestId(TEST_IDS.chatAttachmentDownload);
    expect(screen.getByText('bill.pdf')).toBeInTheDocument();
    expect(requestFile).not.toHaveBeenCalled();

    fireEvent.click(button);

    expect(await screen.findByRole('status')).toHaveTextContent('Open SayLo on your phone');
    expect(requestFile).toHaveBeenCalledWith({ messageId: 'm1', identifier: pdf.identifier });
  });

  it('copies a small photo by itself once while the phone is connected', async () => {
    requestFile.mockResolvedValue({ status: 'notStored' });
    deviceSyncStatusResource.instead(() => of('synced'));
    renderOne(photo);

    await screen.findByRole('status');
    expect(requestFile).toHaveBeenCalledTimes(1);
  });

  it('shows a photo this computer already has', async () => {
    downloadedFileResource.instead(() =>
      of({ identifierHex: toHex(photo.identifier), mimeType: 'image/png', bytes: new Uint8Array([1]), downloadedAt: 1 }),
    );
    renderOne(photo);

    expect(await screen.findByRole('img')).toHaveAttribute('src', expect.stringMatching(/^blob:/));
    expect(requestFile).not.toHaveBeenCalled();
  });
});
