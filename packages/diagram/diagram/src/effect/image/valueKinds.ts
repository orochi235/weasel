import { MINUS_SIGN } from '@weasel-js/quantity';
import { PREVIEW_DENSITY } from '../draw';
import type { EffectValueKind, EffectValueKinds } from '../runner/types';

const bitmapKind: EffectValueKind = {
  show: (value) => `${(value as ImageBitmap).width}×${(value as ImageBitmap).height}`,
  preview(value, size) {
    const width = Math.max(1, Math.round(size.width * PREVIEW_DENSITY));
    const height = Math.max(1, Math.round(size.height * PREVIEW_DENSITY));
    const bitmap = value as ImageBitmap;
    const canvas = new OffscreenCanvas(width, height);
    const scale = Math.min(width / Math.max(1, bitmap.width), height / Math.max(1, bitmap.height));
    const [w, h] = [bitmap.width * scale, bitmap.height * scale];
    canvas.getContext('2d')!.drawImage(bitmap, (width - w) / 2, (height - h) / 2, w, h);
    return canvas.transferToImageBitmap();
  },
  dispose: (value) => (value as ImageBitmap).close(),
};

/** Value kinds for `IMAGE_STAGE_TYPES`: an image or mask shows as its size and
 *  previews as a copy scaled to fit the slot, centered; a number shows to three places. */
export const imageValueKinds: EffectValueKinds = {
  image: bitmapKind,
  mask: bitmapKind,
  number: { show: (value) => (value as number).toFixed(3).replace('-', MINUS_SIGN) },
};
