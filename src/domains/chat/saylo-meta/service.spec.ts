import { describe, expect, it } from 'vitest';

import { type ChatMessage, type MessageContent } from '../session/types';

import { GROUP_ENVELOPE_MARKER, PHOTO_LINK_BASE } from './constants';
import { sayloMetaService } from './service';

const { append, extract, strip, timerOf, isDeletion, toVisibleMessages, toVisibleWelcome } = sayloMetaService;

// `{"e":"60"}` as SayLoMessageMeta.kt writes it: every byte as four two-bit symbols, high bits first.
const E60 =
  '\u2064' +
  '\u200C\u2062\u2060\u2062' + // {
  '\u200B\u2060\u200B\u2060' + // "
  '\u200C\u2060\u200C\u200C' + // e
  '\u200B\u2060\u200B\u2060' + // "
  '\u200B\u2062\u2060\u2060' + // :
  '\u200B\u2060\u200B\u2060' + // "
  '\u200B\u2062\u200C\u2060' + // 6
  '\u200B\u2062\u200B\u200B' + // 0
  '\u200B\u2060\u200B\u2060' + // "
  '\u200C\u2062\u2062\u200C' + // }
  '\u2064';

const text = (value: string): MessageContent => ({ type: 'text', text: value });

const message = (messageId: string, content: MessageContent, extra: Partial<ChatMessage> = {}): ChatMessage => ({
  messageId,
  sessionId: 's',
  peer: { type: 'p2p', accountId: 'a', name: 'Alice' },
  timestamp: 1,
  content,
  status: { direction: 'incoming', state: 'new' },
  ...extra,
});

describe('metadata block', () => {
  it('writes and reads the bytes SayLo for Android does', () => {
    expect(append('hi', { e: '60' })).toBe(`hi${E60}`);
    expect(extract(`hi${E60}`)).toEqual({ e: '60' });
    expect(strip(`hi${E60}`)).toBe('hi');
  });

  it('round-trips text outside ASCII and replaces an earlier block', () => {
    const once = append('ciao', { f: 'perché 🙂.pdf' });
    expect(extract(once)).toEqual({ f: 'perché 🙂.pdf' });
    expect(extract(append(once, { o: '1' }))).toEqual({ o: '1' });
  });

  it.each([
    ['no block', 'plain'],
    ['one delimiter', 'a\u2064'],
    ['a foreign symbol', 'a\u2064xxxx\u2064'],
    ['a broken length', 'a\u2064\u200B\u2064'],
    ['bytes that are not JSON', 'a\u2064\u200B\u200B\u200B\u200B\u2064'],
    ['a block over the limit', `a\u2064${'\u200B'.repeat(257 * 4)}\u2064`],
  ])('reads nothing from %s', (_label, value) => {
    expect(extract(value)).toBeNull();
  });
});

describe('timerOf', () => {
  it.each([
    ['60', 60],
    ['0', 0],
    ['604800', 604800],
    ['604801', null],
    ['-5', null],
    ['1.5', null],
  ])('reads %s as %s', (e, expected) => {
    expect(timerOf(text(append('x', { e })))).toBe(expected);
  });

  it('ignores the time an edit repeats', () => {
    const newContent = { type: 'richText' as const, text: append('x', { e: '60' }) };
    expect(timerOf({ type: 'edit', messageId: 'm', newContent })).toBeNull();
  });
});

describe('toVisibleMessages', () => {
  const visible = (...messages: ChatMessage[]) => toVisibleMessages(messages, 1000).map(({ content }) => content);

  it('shows the text without its block', () => {
    expect(visible(message('m', text(`hi${E60}`)))).toEqual([text('hi')]);
  });

  it('hides group envelopes and whatever refers to them', () => {
    const envelope = message('g', text(`${GROUP_ENVELOPE_MARKER}{"t":"m"}`));
    const reaction = message('r', { type: 'reacted', messageId: 'g', emoji: '👍' });

    expect(visible(envelope, reaction)).toEqual([]);
  });

  it('never gives away view-once content, not even inside a reply or through an edit', () => {
    const secret = append('secret', { o: '1' });
    const shown = visible(
      message('v', text(secret)),
      message('q', { type: 'reply', messageId: 'x', content: text(secret) }),
      message('e', { type: 'edit', messageId: 'v', newContent: { type: 'richText', text: 'secret 2' } }),
    );

    expect(shown[0]).toEqual({ type: 'viewOnce' });
    expect(JSON.stringify(shown)).not.toContain('secret');
  });

  it('hides expired messages and deletion marks', () => {
    const deletion: MessageContent = {
      type: 'edit',
      messageId: 'm',
      newContent: { type: 'richText', text: append('', { d: '1' }) },
    };
    expect(isDeletion(deletion)).toBe(true);
    expect(visible(message('m', text('gone'), { expiresAt: 1000 }), message('d', deletion))).toEqual([]);
    expect(visible(message('m', text('here'), { expiresAt: 1001 }))).toEqual([text('here')]);
  });

  it('drops the public photo link and names the file', () => {
    const content: MessageContent = {
      type: 'richText',
      text: append(`look\n${PHOTO_LINK_BASE}abc`, { f: 'a/..\\b\u202Egpj.exe' }),
    };

    expect(visible(message('m', content))).toEqual([{ type: 'richText', text: 'look', fileName: 'a..bgpj.exe' }]);
  });
});

describe('toVisibleWelcome', () => {
  it('shows the text and hides what must not be seen', () => {
    expect(toVisibleWelcome(`hi${E60}`)).toBe('hi');
    expect(toVisibleWelcome(append('secret', { o: '1' }))).toBeUndefined();
    expect(toVisibleWelcome(`${GROUP_ENVELOPE_MARKER}x`)).toBeUndefined();
    expect(toVisibleWelcome(undefined)).toBeUndefined();
  });
});
