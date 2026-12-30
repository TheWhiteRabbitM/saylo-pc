import { describe, expect, it } from 'vitest';

import { type ChatMessage, type MessageContent } from '@/domains/chat';

import { getMessagePreview, getMessagePreviewIcon } from './message';

const t = (key: string) => key;

function incoming(content: MessageContent): ChatMessage {
  return {
    messageId: 'm1',
    sessionId: 's1',
    content,
    peer: { type: 'p2p', accountId: 'a', name: 'Alice' },
    timestamp: 1,
    status: { direction: 'incoming', state: 'seen' },
  };
}

const file = (mimeType: string, fileName?: string): MessageContent => ({
  type: 'richText',
  fileName,
  attachments: [
    { identifier: new Uint8Array([1]), claimTicket: new Uint8Array(), meta: { type: 'general', mimeType, fileSize: 1 } },
  ],
});

describe('getMessagePreview', () => {
  it('names a view-once message without giving its text away', () => {
    expect(getMessagePreview(incoming({ type: 'viewOnce' }), t)).toBe('feature.chat.preview.viewOnce');
  });

  it('tells a voice message from another file', () => {
    expect(getMessagePreview(incoming(file('audio/mp4')), t)).toBe('feature.chat.preview.voiceMessage');
    expect(getMessagePreviewIcon(incoming(file('audio/mp4')))).toBe('voiceMessage');
    expect(getMessagePreview(incoming(file('application/pdf', 'bill.pdf')), t)).toBe('bill.pdf');
    expect(getMessagePreview(incoming(file('application/pdf')), t)).toBe('feature.chat.preview.file');
  });
});
