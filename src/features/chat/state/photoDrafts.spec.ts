import 'fake-indexeddb/auto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { type FileAttachment, type Photo, type PhotoFailure } from '@/domains/chat';

import { photoDrafts } from './photoDrafts';

const PHOTO: Photo = { bytes: new Uint8Array([1]), mimeType: 'image/jpeg', width: 1, height: 1, blurhash: 'hash' };
const ATTACHMENT: FileAttachment = {
  identifier: new Uint8Array([5]),
  claimTicket: new Uint8Array([6]),
  meta: { type: 'image', mimeType: 'image/jpeg', fileSize: 1, width: 1, height: 1 },
};

const file = () => new File(['x'], 'photo.jpg', { type: 'image/jpeg' });
const draft = () => photoDrafts.drafts$.get()['s1'];
const makeSession = (sendMessage = vi.fn(async () => ({ messageId: 'm1' }))) => ({ sessionId: 's1', sendMessage });
const add = () => photoDrafts.addPhoto('s1', [file()], async () => PHOTO);

afterEach(() => vi.restoreAllMocks());

describe('photoDrafts.addPhoto', () => {
  it('keeps the prepared photo for its chat', async () => {
    const adding = add();
    expect(draft()?.stage).toBe('preparing');
    await adding;

    expect(draft()).toMatchObject({ photo: PHOTO, stage: null, problem: null });
  });

  it('says why a file cannot be sent', async () => {
    await photoDrafts.addPhoto('s1', [file()], async () => 'notAnImage');

    expect(draft()).toMatchObject({ photo: null, problem: 'notAnImage' });
  });

  it('keeps the photo already chosen when several are added at once', async () => {
    await add();
    await photoDrafts.addPhoto('s1', [file(), file()], async () => PHOTO);

    expect(draft()).toMatchObject({ photo: PHOTO, problem: 'oneAtATime' });
  });

  it('forgets a photo removed while it was being prepared', async () => {
    const adding = add();
    photoDrafts.removePhoto('s1');
    await adding;

    expect(draft()).toBeUndefined();
  });
});

describe('photoDrafts.sendPhoto', () => {
  it('sends the photo with its caption and clears the draft', async () => {
    await add();
    const session = makeSession();

    await photoDrafts.sendPhoto(session, 'hello', async () => ATTACHMENT);

    expect(session.sendMessage).toHaveBeenCalledWith({ type: 'richText', text: 'hello', attachments: [ATTACHMENT] });
    expect(draft()).toBeUndefined();
  });

  it('keeps photo and caption when the upload fails, and sends them on the next try', async () => {
    await add();
    const session = makeSession();
    const upload = vi.fn(async (): Promise<FileAttachment | PhotoFailure> => 'declined');

    await expect(photoDrafts.sendPhoto(session, 'hello', upload)).rejects.toThrow();
    expect(draft()).toMatchObject({ photo: PHOTO, stage: null, problem: 'declined', caption: 'hello' });
    expect(session.sendMessage).not.toHaveBeenCalled();

    upload.mockResolvedValue(ATTACHMENT);
    await photoDrafts.sendPhoto(session, 'hello', upload);
    expect(session.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('does not upload again when only the message failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await add();
    const upload = vi.fn(async () => ATTACHMENT);
    const sendMessage = vi.fn(async () => ({ messageId: 'm1' })).mockRejectedValueOnce(new Error('offline'));

    await expect(photoDrafts.sendPhoto(makeSession(sendMessage), '', upload)).rejects.toThrow('offline');
    expect(draft()?.problem).toBe('sendFailed');
    await photoDrafts.sendPhoto(makeSession(sendMessage), '', upload);

    expect(upload).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledTimes(2);
  });

  it('gives the photo back at once when cancelled, and never sends it afterwards', async () => {
    await add();
    const session = makeSession();
    let finish: (attachment: FileAttachment) => void = () => {};
    const upload = () => new Promise<FileAttachment>(resolve => (finish = resolve));

    const sending = photoDrafts.sendPhoto(session, 'hello', upload);
    photoDrafts.cancelSending('s1');
    await expect(sending).rejects.toThrow('cancelled');
    finish(ATTACHMENT);
    await Promise.resolve();

    expect(draft()).toMatchObject({ photo: PHOTO, stage: null, problem: null });
    expect(session.sendMessage).not.toHaveBeenCalled();
  });
});
