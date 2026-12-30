import { encode } from 'blurhash';

import { INLINE_MAX_BYTES } from '../hop/constants';

import { BLURHASH_SIDE, MAX_ANIMATION_BYTES, MAX_SOURCE_BYTES, PHOTO_MIME_TYPE, PHOTO_QUALITY, PHOTO_SIDES } from './constants';
import { photoService } from './service';
import { type Photo, type PhotoProblem } from './types';

function draw(image: ImageBitmap, side: number): { canvas: OffscreenCanvas; context: OffscreenCanvasRenderingContext2D } {
  const { width, height } = photoService.fitInside(image.width, image.height, side);
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('[photo] this computer cannot draw the picture');
  // A JPEG has no transparency; without a ground the clear parts of a PNG turn black.
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);

  return { canvas, context };
}

function blurhashOf(image: ImageBitmap): string {
  const { canvas, context } = draw(image, BLURHASH_SIDE);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);

  return encode(data, width, height, 4, 3);
}

async function toJpeg(image: ImageBitmap): Promise<Pick<Photo, 'bytes' | 'width' | 'height'> | null> {
  for (const side of PHOTO_SIDES) {
    const { canvas } = draw(image, side);
    const blob = await canvas.convertToBlob({ type: PHOTO_MIME_TYPE, quality: PHOTO_QUALITY });
    if (blob.size <= INLINE_MAX_BYTES) {
      return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
    }
  }

  return null;
}

/** Redraws a picture so that only its pixels are left. An animated GIF keeps moving, cleaned of everything else. */
async function preparePhoto(file: Blob): Promise<Photo | PhotoProblem> {
  if (file.size > MAX_SOURCE_BYTES) return 'tooLarge';

  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    return 'notAnImage';
  }

  try {
    const blurhash = blurhashOf(image);
    const animation = photoService.cleanGif(new Uint8Array(await file.arrayBuffer()));
    if (animation) {
      if (animation.length > MAX_ANIMATION_BYTES) return 'tooLarge';

      return { bytes: animation, mimeType: 'image/gif', width: image.width, height: image.height, blurhash };
    }
    const jpeg = await toJpeg(image);

    return jpeg ? { ...jpeg, mimeType: PHOTO_MIME_TYPE, blurhash } : 'tooLarge';
  } finally {
    image.close();
  }
}

export const photoGateway = { preparePhoto };
