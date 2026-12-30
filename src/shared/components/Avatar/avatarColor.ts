const COLORS = [
  'bg-ds-avatar-bg-amethyst text-ds-avatar-fg-amethyst',
  'bg-ds-avatar-bg-emerald text-ds-avatar-fg-emerald',
  'bg-ds-avatar-bg-garnet text-ds-avatar-fg-garnet',
  'bg-ds-avatar-bg-onyx text-ds-avatar-fg-onyx',
  'bg-ds-avatar-bg-opal text-ds-avatar-fg-opal',
  'bg-ds-avatar-bg-pearl text-ds-avatar-fg-pearl',
  'bg-ds-avatar-bg-ruby text-ds-avatar-fg-ruby',
  'bg-ds-avatar-bg-sapphire text-ds-avatar-fg-sapphire',
  'bg-ds-avatar-bg-topaz text-ds-avatar-fg-topaz',
  'bg-ds-avatar-bg-turquoise text-ds-avatar-fg-turquoise',
];

const ACCOUNT = /^(?:0x)?([0-9a-f]{64})$/i;

function bytesOf(account: string | undefined, label: string): Uint8Array {
  const hex = account?.match(ACCOUNT)?.[1];

  return hex ? Uint8Array.from(hex.match(/../g) ?? [], byte => parseInt(byte, 16)) : new TextEncoder().encode(label);
}

/** The colour SayLo for Android picks (`AvatarColorScheme.from`): Java's hash of the signed bytes, modulo the ten schemes. */
export function avatarColor(account: string | undefined, label: string): string {
  let hash = 1;
  for (const byte of bytesOf(account, label)) hash = (Math.imul(31, hash) + ((byte << 24) >> 24)) | 0;

  return COLORS[Math.abs(hash % COLORS.length)] ?? '';
}
