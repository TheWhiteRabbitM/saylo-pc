import { Bytes, Enum, Struct, Vector, u32, u64 } from 'scale-ts';
import * as v from 'valibot';

// The SCALE types of `VersionedHopPoolEntry.kt` and `HopMultiSigner.kt`.

export const poolEntryCodec = Enum({
  V1: Enum({
    Inline: Bytes(),
    Chunked: Struct({ totalSize: u64, chunks: Vector(Bytes()) }),
  }),
});

export const multiSignerCodec = Enum({ Ed25519: Bytes(32), Sr25519: Bytes(32), Ecdsa: Bytes(33) });
export const multiSignatureCodec = Enum({ Ed25519: Bytes(64), Sr25519: Bytes(64), Ecdsa: Bytes(65) });

export const canPromoteArgsCodec = Struct({ who: Bytes(32), dataLength: u32 });

export const rpcResponseSchema = v.object({
  id: v.number(),
  result: v.optional(v.unknown()),
  error: v.optional(v.object({ code: v.number() })),
});

export const submitResultSchema = v.object({ poolStatus: v.looseObject({}) });
