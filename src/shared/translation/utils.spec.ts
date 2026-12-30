import { describe, expect, it } from 'vitest';

import { flattenMessages } from './utils';

describe('flattenMessages', () => {
  it('joins nested keys with dots', () => {
    expect(flattenMessages({ a: { b: { c: 'deep' } }, d: 'top' })).toEqual({ 'a.b.c': 'deep', d: 'top' });
  });

  it('leaves out anything that is not text', () => {
    expect(flattenMessages({ a: 1, b: null, c: 'kept' })).toEqual({ c: 'kept' });
  });
});
