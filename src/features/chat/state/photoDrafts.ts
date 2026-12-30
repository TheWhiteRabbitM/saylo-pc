import { createState } from '@/shared/rxstate';
import {
  type ChatSession,
  type FileAttachment,
  type Photo,
  type PhotoFailure,
  type PhotoProblem,
  type PhotoUploadStage,
  photoUseCase,
} from '@/domains/chat';
import { photoUploadUseCase } from '@/aggregates/p2p-chat';

export type PhotoDraftProblem = PhotoProblem | PhotoFailure | 'oneAtATime' | 'sendFailed';

export type PhotoDraft = {
  /** `null` while the picture is being prepared, or when it cannot be sent. */
  photo: Nullable<Photo>;
  stage: Nullable<PhotoUploadStage>;
  problem: Nullable<PhotoDraftProblem>;
  /** The text it was last sent with, for a room reopened before the photo went out. */
  caption: string;
  /** Set once uploaded, so another attempt to send does not upload it again. */
  attachment: Nullable<FileAttachment>;
  controller: AbortController;
};

// Kept outside the room: leaving a chat must neither stop a photo on its way nor lose one that failed.
const drafts$ = createState<Record<string, PhotoDraft>>({});

function emptyDraft(change: Partial<PhotoDraft>): PhotoDraft {
  return {
    photo: null,
    stage: null,
    problem: null,
    caption: '',
    attachment: null,
    controller: new AbortController(),
    ...change,
  };
}

/** Changes a draft only while it is still the one the caller started from. */
function update(sessionId: string, controller: AbortController, change: Partial<PhotoDraft>): void {
  drafts$.set(drafts => {
    const draft = drafts[sessionId];

    return draft?.controller === controller ? { ...drafts, [sessionId]: { ...draft, ...change } } : drafts;
  });
}

function removePhoto(sessionId: string): void {
  drafts$.get()[sessionId]?.controller.abort();
  drafts$.set(drafts => Object.fromEntries(Object.entries(drafts).filter(([id]) => id !== sessionId)));
}

async function addPhoto(sessionId: string, files: File[], prepare = photoUseCase.preparePhoto): Promise<void> {
  const [file] = files;
  const current = drafts$.get()[sessionId];
  if (!file || current?.stage) return;
  if (files.length > 1) {
    drafts$.set(drafts => ({ ...drafts, [sessionId]: { ...(current ?? emptyDraft({})), problem: 'oneAtATime' } }));

    return;
  }

  const draft = emptyDraft({ stage: 'preparing' });
  const { controller } = draft;
  drafts$.set(drafts => ({ ...drafts, [sessionId]: draft }));
  try {
    const photo = await prepare(file);
    update(sessionId, controller, typeof photo === 'string' ? { stage: null, problem: photo } : { stage: null, photo });
  } catch (error) {
    console.error('[chat] could not prepare the photo:', error);
    update(sessionId, controller, { stage: null, problem: 'notAnImage' });
  }
}

/** Stops waiting for the upload and gives the photo back to the composer. */
function cancelSending(sessionId: string): void {
  const draft = drafts$.get()[sessionId];
  if (!draft) return;
  draft.controller.abort();
  update(sessionId, draft.controller, { stage: null, controller: new AbortController() });
}

function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(new Error('[chat] sending the photo was cancelled')), { once: true });
    }),
  ]);
}

/** Uploads and sends the photo of a chat. Rejects when it did not go out; the draft then says why and stays. */
async function sendPhoto(
  session: Pick<ChatSession, 'sessionId' | 'sendMessage'>,
  caption: string,
  upload = photoUploadUseCase.uploadPhoto,
): Promise<void> {
  const { sessionId } = session;
  const draft = drafts$.get()[sessionId];
  if (!draft?.photo || draft.stage) return;
  const { photo, controller } = draft;
  const change = (next: Partial<PhotoDraft>) => update(sessionId, controller, next);
  change({ stage: 'uploading', problem: null, caption });

  let attachment = draft.attachment;
  if (!attachment) {
    const onStage = (stage: PhotoUploadStage) => change({ stage });
    let uploaded: FileAttachment | PhotoFailure;
    try {
      uploaded = await untilAborted(upload(photo, { onStage, signal: controller.signal }), controller.signal);
    } catch (error) {
      change({ stage: null, problem: 'network' });
      throw error;
    }
    if (typeof uploaded === 'string') {
      change({ stage: null, problem: uploaded });
      throw new Error(`[chat] the photo was not uploaded: ${uploaded}`);
    }
    attachment = uploaded;
    change({ attachment });
  }

  try {
    await photoUseCase.sendPhoto({ session, photo, attachment, caption });
  } catch (error) {
    console.error('[chat] Failed to send the photo:', error);
    change({ stage: null, problem: 'sendFailed' });
    throw error;
  }
  if (drafts$.get()[sessionId]?.controller === controller) removePhoto(sessionId);
}

export const photoDrafts = { drafts$, addPhoto, removePhoto, cancelSending, sendPhoto };
