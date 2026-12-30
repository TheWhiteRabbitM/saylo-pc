import { describe, expect, it } from 'vitest';

import { toExternalLink } from './externalLinks';

describe('toExternalLink', () => {
  it('passes an https page on', () => {
    expect(toExternalLink('https://example.com/a?b=c#d')).toBe('https://example.com/a?b=c#d');
  });

  it.each([
    'http://example.com',
    'file:///C:/Windows/system.ini',
    'ms-settings:privacy',
    'javascript:alert(1)',
    'example.com',
    '',
  ])('refuses %s', url => {
    expect(toExternalLink(url)).toBeNull();
  });
});
