import { NEVER } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { type ChatMessage, type ChatSession, type P2PChatRequest, type ReactionAggregate } from '@/domains/chat';

import { chatService } from './service';

const message = (id: string, direction: 'outgoing' | 'incoming'): ChatMessage => ({
  messageId: id,
  sessionId: 's',
  peer: { type: 'p2p', accountId: 'acc', name: 'peer' },
  timestamp: 0,
  content: { type: 'text', text: 't' },
  status: direction === 'outgoing' ? { direction: 'outgoing', state: 'sent' } : { direction: 'incoming', state: 'seen' },
});

const aggregate = (emoji: string, reactors: { name: string; isMe: boolean }[]): ReactionAggregate => ({
  emoji,
  count: reactors.length,
  reactedByMe: reactors.some(r => r.isMe),
  reactors,
});

describe('reactionKeysOnOwnMessages', () => {
  it('includes reactions on the user own outgoing messages', () => {
    const messages = [message('m1', 'outgoing')];
    const reactions = new Map([['m1', [aggregate('👍', [{ name: 'Alice', isMe: false }])]]]);

    const keys = chatService.reactionKeysOnOwnMessages(messages, reactions);

    expect(keys.size).toBe(1);
    expect([...keys][0]).toContain('m1');
  });

  it('excludes reactions on incoming messages', () => {
    const messages = [message('m1', 'incoming')];
    const reactions = new Map([['m1', [aggregate('👍', [{ name: 'Alice', isMe: false }])]]]);

    expect(chatService.reactionKeysOnOwnMessages(messages, reactions).size).toBe(0);
  });

  it("counts the user's own reactions too (e.g. made on another device)", () => {
    const messages = [message('m1', 'outgoing')];
    const reactions = new Map([['m1', [aggregate('👍', [{ name: 'You', isMe: true }])]]]);

    expect(chatService.reactionKeysOnOwnMessages(messages, reactions).size).toBe(1);
  });

  it('keys each reactor+emoji distinctly, including the user own within a mixed aggregate', () => {
    const messages = [message('m1', 'outgoing')];
    const reactions = new Map([
      [
        'm1',
        [
          aggregate('👍', [
            { name: 'Alice', isMe: false },
            { name: 'You', isMe: true },
          ]),
          aggregate('🔥', [{ name: 'Bob', isMe: false }]),
        ],
      ],
    ]);

    expect(chatService.reactionKeysOnOwnMessages(messages, reactions).size).toBe(3);
  });
});

describe('messageIdOfReactionKey', () => {
  it('reads the message id back from a reaction key', () => {
    const keys = chatService.reactionKeysOnOwnMessages(
      [message('m1', 'outgoing')],
      new Map([['m1', [aggregate('👍', [{ name: 'Alice', isMe: false }])]]]),
    );

    expect([...keys].map(chatService.messageIdOfReactionKey)).toEqual(['m1']);
  });
});

describe('formatCallDuration', () => {
  it.each([
    [0, '0:00'],
    [9_000, '0:09'],
    [59_000, '0:59'],
    [60_000, '1:00'],
    [125_000, '2:05'],
    [3_600_000, '1:00:00'],
    [3_725_000, '1:02:05'],
  ])('%dms → %s', (ms, expected) => {
    expect(chatService.formatCallDuration(ms)).toBe(expected);
  });
});

describe('toMessageSegments', () => {
  const segments = chatService.toMessageSegments;

  it('keeps text without links as one text segment', () => {
    expect(segments('just a message')).toEqual([{ type: 'text', text: 'just a message' }]);
  });

  it('turns an https URL into an external link and leaves the punctuation around it as text', () => {
    expect(segments('(see https://example.com/a?b=1).')).toEqual([
      { type: 'text', text: '(see ' },
      { type: 'external', text: 'https://example.com/a?b=1', href: 'https://example.com/a?b=1' },
      { type: 'text', text: ').' },
    ]);
  });

  it.each(['http://example.com', 'example.com', 'file:///c:/x', 'javascript:alert(1)'])('keeps %s as text', text => {
    expect(segments(text)).toEqual([{ type: 'text', text }]);
  });

  it('preserves whitespace and newlines verbatim', () => {
    const text = 'a\nhttps://example.com\n\nb';
    const result = segments(text);
    expect(result.map(segment => segment.text).join('')).toBe(text);
    expect(result.map(segment => segment.type)).toEqual(['text', 'external', 'text']);
  });
});

describe('attachments', () => {
  it.each([
    ['image/jpeg', 'image'],
    ['image/svg+xml', 'file'],
    ['video/mp4', 'video'],
    ['audio/mp4', 'audio'],
    ['application/pdf', 'file'],
  ])('shows %s as %s', (mimeType, kind) => {
    expect(chatService.attachmentKind(mimeType)).toBe(kind);
  });

  it('copies only small photos and voice messages without asking', () => {
    expect(chatService.isDownloadedAutomatically({ mimeType: 'audio/mp4', fileSize: 1000 })).toBe(true);
    expect(chatService.isDownloadedAutomatically({ mimeType: 'image/png', fileSize: 50_000_000 })).toBe(false);
    expect(chatService.isDownloadedAutomatically({ mimeType: 'application/pdf', fileSize: 1000 })).toBe(false);
  });

  it('names a file after its type only when the type is plain', () => {
    expect(chatService.defaultFileName('image/png')).toBe('SayLo.png');
    expect(chatService.defaultFileName('application/x-../../evil')).toBe('SayLo');
  });
});

describe('findCancelledRequest', () => {
  const cancelled = (requestId: string, peerId: string, timestamp: number): P2PChatRequest => ({
    requestId,
    peerId,
    peerUsername: 'mysticRiver.88',
    direction: 'incoming',
    status: 'cancelled',
    timestamp,
    userId: '0xuser',
    lastUpdate: 0,
  });

  const older = cancelled('req-1', '0xpeer', 1_000);
  const newer = cancelled('req-2', '0xpeer', 2_000);

  it('returns the newest cancelled request of the peer', () => {
    expect(chatService.findCancelledRequest([newer, older], '0xpeer')).toBe(newer);
    expect(chatService.findCancelledRequest([older, newer], '0xpeer')).toBe(newer);
  });

  it('ignores a request of the peer that is not a cancelled incoming one', () => {
    const pending: P2PChatRequest = { ...cancelled('req-3', '0xpeer', 3_000), status: 'pending' };
    const outgoing: P2PChatRequest = { ...cancelled('req-4', '0xpeer', 4_000), direction: 'outgoing' };

    expect(chatService.findCancelledRequest([older, pending, outgoing], '0xpeer')).toBe(older);
    expect(chatService.findCancelledRequest([pending, outgoing], '0xpeer')).toBeNull();
  });

  it('returns null for another peer', () => {
    expect(chatService.findCancelledRequest([older, newer], '0xother')).toBeNull();
  });

  it('returns null for a null peer', () => {
    expect(chatService.findCancelledRequest([older, newer], null)).toBeNull();
  });
});

describe('chooseRoomPane', () => {
  const request = (requestId: string, direction: P2PChatRequest['direction']): P2PChatRequest => ({
    requestId,
    peerId: '0xpeer',
    peerUsername: 'mysticRiver.88',
    direction,
    status: 'pending',
    timestamp: 1_000,
    userId: '0xuser',
    lastUpdate: 0,
  });

  const outgoing = request('req-out', 'outgoing');
  const incoming = request('req-in', 'incoming');
  const cancelled: P2PChatRequest = { ...request('req-cancelled', 'incoming'), status: 'cancelled' };
  const session: ChatSession = {
    sessionId: '0xpeer',
    roomId: '0xpeer',
    name: NEVER,
    messages: NEVER,
    lastMessage: NEVER,
    unreadCount: NEVER,
    participants: NEVER,
    capabilities: NEVER,
    sendMessage: async () => ({ messageId: 'm' }),
    markAsRead: async () => {},
    deleteSession: async () => {},
  };
  const none = { hasDraft: false, outgoing: null, incoming: null, session: null, cancelled: null };

  it('is empty when nothing is selected', () => {
    expect(chatService.chooseRoomPane(none)).toEqual({ kind: 'empty' });
  });

  it('shows the cancelled request when it is all there is', () => {
    expect(chatService.chooseRoomPane({ ...none, cancelled })).toEqual({ kind: 'cancelled', request: cancelled });
  });

  it('prefers a session over a cancelled request', () => {
    expect(chatService.chooseRoomPane({ ...none, session, cancelled })).toEqual({ kind: 'session', session });
  });

  it('prefers an incoming request over a session', () => {
    expect(chatService.chooseRoomPane({ ...none, incoming, session })).toEqual({ kind: 'incoming', request: incoming });
  });

  it('prefers an outgoing request over an incoming one', () => {
    expect(chatService.chooseRoomPane({ ...none, outgoing, incoming })).toEqual({ kind: 'outgoing', request: outgoing });
  });

  it('prefers the draft over everything', () => {
    expect(chatService.chooseRoomPane({ hasDraft: true, outgoing, incoming, session, cancelled })).toEqual({
      kind: 'draft',
    });
  });
});
