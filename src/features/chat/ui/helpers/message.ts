import { type ChatMessage, type MessageContent } from '@/domains/chat';

import { callTitleKey, deriveCallStates } from './callState';

type Translate = (key: string, values?: Record<string, string>) => string;

export function getPlainText(content: MessageContent): string {
  switch (content.type) {
    case 'text':
      return content.text;
    case 'richText':
      return content.text ?? '';
    case 'reply':
      return getPlainText(content.content);
    default:
      return '';
  }
}

export function getMessagePreview(message: ChatMessage, t: Translate): string {
  const { content } = message;

  switch (content.type) {
    case 'text':
      return content.text;
    case 'contactAdded':
      return t('feature.chat.preview.contactAdded');
    case 'leftChat':
      return t('feature.chat.preview.leftChat');
    case 'reply':
      return getPlainText(content) || t('feature.chat.preview.reply');
    case 'richText': {
      if (content.text) return content.text;
      const attachment = content.attachments?.[0];
      if (!attachment) return '';
      if (attachment.meta.type === 'image') return t('feature.chat.preview.photo');
      if (attachment.meta.type === 'video') return t('feature.chat.preview.video');
      if (attachment.meta.mimeType.startsWith('audio/')) return t('feature.chat.preview.voiceMessage');

      return content.fileName ?? t('feature.chat.preview.file');
    }
    case 'edit':
      return content.newContent.text ?? '';
    case 'custom':
      return content.alt ?? t('feature.chat.preview.unsupported');
    case 'viewOnce':
      return t('feature.chat.preview.viewOnce');
    case 'transfer':
      return t('feature.chat.preview.payment');
    case 'callSignal':
      if (content.signal !== 'offer') return '';

      return t(content.purpose === 'video' ? 'feature.chat.call.title.video' : 'feature.chat.call.title.voice');
    default:
      return '';
  }
}

export type MessagePreviewIcon = 'image' | 'video' | 'file' | 'voiceCall' | 'videoCall' | 'voiceMessage' | null;

export function getMessagePreviewIcon(message: ChatMessage): MessagePreviewIcon {
  if (message.content.type === 'callSignal') {
    if (message.content.signal !== 'offer') return null;

    return message.content.purpose === 'video' ? 'videoCall' : 'voiceCall';
  }

  if (message.content.type !== 'richText') return null;
  const attachment = message.content.attachments?.[0];
  if (!attachment) return null;
  if (attachment.meta.type === 'image') return 'image';
  if (attachment.meta.type === 'video') return 'video';

  return attachment.meta.mimeType.startsWith('audio/') ? 'voiceMessage' : 'file';
}

export type MessagePreview = {
  text: string;
  icon: MessagePreviewIcon;
};

export const EMPTY_PREVIEW: MessagePreview = { text: '', icon: null };

/**
 * The preview for a message, resolving a call to the same state-aware title
 * `CallMessageBubble` renders. `messages` is the room's full message list —
 * the call state is derived from the offer's answer/closed signals.
 */
export function getPreview(message: ChatMessage, messages: ChatMessage[], t: Translate): MessagePreview {
  const icon = getMessagePreviewIcon(message);
  if (message.content.type !== 'callSignal') return { text: getMessagePreview(message, t), icon };

  const state = deriveCallStates(messages).get(message.messageId);
  if (!state) return { text: getMessagePreview(message, t), icon };

  return { text: t(callTitleKey(state, message.status.direction === 'outgoing', message.content.purpose === 'video')), icon };
}

export type LatestEdit = {
  text: string;
  timestamp: number;
};

export function deriveLatestEdits(messages: ChatMessage[]): Map<string, LatestEdit> {
  const edits = new Map<string, LatestEdit>();

  for (const msg of messages) {
    if (msg.content.type !== 'edit') continue;

    const targetId = msg.content.messageId;
    const existing = edits.get(targetId);

    if (!existing || msg.timestamp > existing.timestamp) {
      edits.set(targetId, {
        text: msg.content.newContent.text ?? '',
        timestamp: msg.timestamp,
      });
    }
  }

  return edits;
}

export type EditHistoryEntry = {
  text: string;
  timestamp: number;
};

export function getEditHistory(messages: ChatMessage[], targetMessageId: string): EditHistoryEntry[] {
  const entries: EditHistoryEntry[] = [];

  for (const msg of messages) {
    if (msg.content.type !== 'edit') continue;
    if (msg.content.messageId !== targetMessageId) continue;

    entries.push({
      text: msg.content.newContent.text ?? '',
      timestamp: msg.timestamp,
    });
  }

  return entries.sort((a, b) => b.timestamp - a.timestamp);
}
