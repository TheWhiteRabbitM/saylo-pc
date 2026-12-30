import { concatBytes } from '@noble/hashes/utils.js';

const GIF_HEADER = /^GIF8[79]a/;
const HEADER_BYTES = 13;
const IMAGE_DESCRIPTOR_BYTES = 10;

const EXTENSION = 0x21;
const IMAGE = 0x2c;
const TRAILER = 0x3b;
const GRAPHIC_CONTROL = 0xf9;
const APPLICATION = 0xff;
const LOOP_APPLICATIONS = ['NETSCAPE2.0', 'ANIMEXTS1.0'];

function isGif(bytes: Uint8Array): boolean {
  return GIF_HEADER.test(String.fromCharCode(...bytes.subarray(0, 6)));
}

function colorTableBytes(flags: number): number {
  return flags & 0x80 ? 3 * 2 ** ((flags & 0x07) + 1) : 0;
}

/**
 * The same animation with only what is needed to play it: comments, XMP and every other note a program left in the file
 * are dropped, and so is anything after its end. `null` when the file does not read as a GIF.
 */
function cleanGif(bytes: Uint8Array): Uint8Array | null {
  if (!isGif(bytes)) return null;

  const at = (offset: number): number => {
    const byte = bytes[offset];
    if (byte === undefined) throw new RangeError('truncated GIF');

    return byte;
  };
  const skipSubBlocks = (offset: number): number => {
    let next = offset;
    while (at(next) !== 0) next += at(next) + 1;

    return next + 1;
  };

  try {
    let position = HEADER_BYTES + colorTableBytes(at(10));
    const kept = [bytes.subarray(0, position)];
    let hasImage = false;

    while (at(position) !== TRAILER) {
      const start = position;
      if (at(position) === IMAGE) {
        const data = position + IMAGE_DESCRIPTOR_BYTES + colorTableBytes(at(position + 9));
        position = skipSubBlocks(data + 1);
        hasImage = true;
        kept.push(bytes.subarray(start, position));
      } else if (at(position) === EXTENSION) {
        const label = at(position + 1);
        position = skipSubBlocks(position + 2);
        const application = String.fromCharCode(...bytes.subarray(start + 3, start + 14));
        const isLoop = label === APPLICATION && LOOP_APPLICATIONS.includes(application);
        if (label === GRAPHIC_CONTROL || isLoop) kept.push(bytes.subarray(start, position));
      } else {
        return null;
      }
    }

    return hasImage ? concatBytes(...kept, Uint8Array.of(TRAILER)) : null;
  } catch {
    return null;
  }
}

/** The size that fits a square of `side`, never larger than the original. */
function fitInside(width: number, height: number, side: number): { width: number; height: number } {
  const scale = Math.min(1, side / Math.max(width, height));

  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export const photoService = { isGif, cleanGif, fitInside };
