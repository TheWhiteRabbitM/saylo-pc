import { describe, expect, it } from 'vitest';

import { consumerIdentityService } from './service';

const bytes = (text: string) => new TextEncoder().encode(text);
const chatKey = `0x00${'ab'.repeat(32)}${'00'.repeat(32)}`;

describe('consumerIdentityService', () => {
  it('reads the name and the chat key of a lite account', () => {
    expect(consumerIdentityService.toConsumerIdentity('alice', { lite: { label: bytes('alice.42'), chat: chatKey } })).toEqual({
      accountId: 'alice',
      username: 'alice.42',
      chatKey: `0x${'ab'.repeat(32)}`,
    });
  });

  it('prefers the full name and keeps the lite key', () => {
    const identity = consumerIdentityService.toConsumerIdentity('alice', {
      lite: { label: bytes('alice.42'), chat: chatKey },
      full: { label: bytes('alice') },
    });

    expect(identity).toMatchObject({ username: 'alice', chatKey: `0x${'ab'.repeat(32)}` });
  });

  it('keeps the name when the key type is unknown', () => {
    const identity = consumerIdentityService.toConsumerIdentity('bob', {
      lite: { label: bytes('bob.07'), chat: `0x04${'ab'.repeat(64)}` },
    });

    expect(identity).toEqual({ accountId: 'bob', username: 'bob.07', chatKey: null });
  });

  it('has no identity for an empty or unknown row', () => {
    expect(consumerIdentityService.toConsumerIdentity('x', undefined)).toBeNull();
    expect(consumerIdentityService.toConsumerIdentity('x', {})).toBeNull();
  });

  it('searches by prefix, shortest name first, ignoring case and the leading @', () => {
    const entries = ['alicia', 'bob', 'ali', 'alice'].map(label => ({ accountId: label, label }));

    expect(consumerIdentityService.searchDirectory(entries, ' @ALI ').map(entry => entry.label)).toEqual([
      'ali',
      'alice',
      'alicia',
    ]);
    expect(consumerIdentityService.searchDirectory(entries, '@')).toEqual([]);
  });

  it('returns at most 30 names', () => {
    const entries = Array.from({ length: 40 }, (_, i) => ({ accountId: String(i), label: `a${i}` }));

    expect(consumerIdentityService.searchDirectory(entries, 'a')).toHaveLength(30);
  });
});
