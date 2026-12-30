import { concatBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { describe, expect, it } from 'vitest';

import { photoService } from './service';

const bytes = (...values: number[]) => Uint8Array.from(values);
const block = (text: string) => concatBytes(bytes(text.length), utf8ToBytes(text));

// A 1×1 picture with a two-colour table.
const HEADER = concatBytes(utf8ToBytes('GIF89a'), bytes(1, 0, 1, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255));
const LOOP = concatBytes(bytes(0x21, 0xff), block('NETSCAPE2.0'), bytes(3, 1, 0, 0, 0));
const CONTROL = bytes(0x21, 0xf9, 4, 0, 10, 0, 0, 0);
const FRAME = bytes(0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0, 2, 2, 0x4c, 1, 0);
const COMMENT = concatBytes(bytes(0x21, 0xfe), block('taken at home'), bytes(0));
const XMP = concatBytes(bytes(0x21, 0xff), block('XMP DataXMP'), block('<x:xmpmeta/>'), bytes(0));
const END = bytes(0x3b);

describe('cleanGif', () => {
  const clean = concatBytes(HEADER, LOOP, CONTROL, FRAME, CONTROL, FRAME, END);

  it('leaves an animation without notes as it is', () => {
    expect(photoService.cleanGif(clean)).toEqual(clean);
  });

  it('drops comments, XMP and anything after the end, and keeps every frame', () => {
    const noted = concatBytes(HEADER, COMMENT, LOOP, XMP, CONTROL, FRAME, COMMENT, CONTROL, FRAME, END, utf8ToBytes('more'));

    expect(photoService.cleanGif(noted)).toEqual(clean);
  });

  it('refuses what does not read as a GIF', () => {
    expect(photoService.cleanGif(bytes(0xff, 0xd8, 0xff))).toBeNull();
    expect(photoService.cleanGif(clean.slice(0, -4))).toBeNull();
    expect(photoService.cleanGif(concatBytes(HEADER, bytes(0x99), END))).toBeNull();
    expect(photoService.cleanGif(concatBytes(HEADER, END))).toBeNull();
  });
});

describe('isGif', () => {
  it('goes by the content, not by the name of the file', () => {
    expect(photoService.isGif(HEADER)).toBe(true);
    expect(photoService.isGif(utf8ToBytes('GIF90a'))).toBe(false);
  });
});

describe('fitInside', () => {
  it('shrinks the longest side and never enlarges', () => {
    expect(photoService.fitInside(4000, 3000, 2000)).toEqual({ width: 2000, height: 1500 });
    expect(photoService.fitInside(300, 200, 2000)).toEqual({ width: 300, height: 200 });
    expect(photoService.fitInside(10_000, 1, 100)).toEqual({ width: 100, height: 1 });
  });
});
