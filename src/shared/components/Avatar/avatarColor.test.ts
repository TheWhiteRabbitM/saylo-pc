import { describe, expect, it } from 'vitest';

import { avatarColor } from './avatarColor';

describe('avatarColor', () => {
  it('hashes the account bytes as Java does', () => {
    let hash = 1n;
    for (let i = 0; i < 32; i++) hash = BigInt.asIntN(32, hash * 31n - 1n);
    const index = Number(hash % 10n < 0n ? -(hash % 10n) : hash % 10n);
    const order = ['amethyst', 'emerald', 'garnet', 'onyx', 'opal', 'pearl', 'ruby', 'sapphire', 'topaz', 'turquoise'];

    expect(avatarColor(`0x${'ff'.repeat(32)}`, 'x')).toContain(order[index]);
  });

  it('keeps the colour of an account whatever its name', () => {
    const account = '0x' + '12'.repeat(32);

    expect(avatarColor(account, 'ada')).toBe(avatarColor(account, 'grace'));
  });

  it('falls back to the name', () => {
    expect(avatarColor(undefined, 'ada')).toMatch(/^bg-ds-avatar-bg-/);
  });
});
