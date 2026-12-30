import { Bytes, Enum } from '@novasamatech/scale';
import { Struct } from 'scale-ts';
import * as v from 'valibot';

import { hexString } from '@/shared/types';

/**
 * A chat key as the chain records it (CHAT-RFC-0004 §4): the key type, the key, and zeros up to 65 bytes. The padding
 * is a field because the RFC asks readers to ignore it rather than check it. Decoding throws on an unknown key type.
 */
export const chatKeyCodec = Enum({
  X25519: Struct({ key: Bytes(32), padding: Bytes(32) }),
});

const nameEntrySchema = v.object({
  label: v.instance(Uint8Array),
  chat: v.optional(v.nullable(hexString)),
});

export const accountNamesSchema = v.object({
  lite: v.optional(v.nullable(nameEntrySchema)),
  full: v.optional(v.nullable(nameEntrySchema)),
});
