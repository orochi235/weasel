import type { DitherMethod, Rgb } from './types';
import { wrapPositive } from '@weasel-js/geom';

/** The classic 4×4 Bayer index matrix, row-major. The GPU shader embeds this
 *  same array, so the two paths cannot drift. */
export const BAYER_4X4: readonly number[] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Rec. 601 luma weights. */
export const LUMA: readonly [number, number, number] = [0.299, 0.587, 0.114];

export const DEFAULT_THRESHOLD = 128;

export const WHITE: Rgb = [255, 255, 255];

/** Every `DitherMethod`, the error-diffusion ones last. */
export const DITHER_METHODS: readonly DitherMethod[] = ['threshold', 'bayer', 'floyd-steinberg', 'atkinson'];

/** Throws unless `method` is one of `methods`. */
export function checkMethod(caller: string, method: unknown, methods: readonly string[]): void {
  if (!methods.includes(method as string)) {
    throw new RangeError(`${caller}: '${String(method)}' is not a method it takes (${methods.join(', ')})`);
  }
}

/** Throws unless `width` and `height` are whole numbers of pixels, zero included. */
export function checkImageSize(caller: string, width: number, height: number): void {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 0 || height < 0) {
    throw new RangeError(`${caller}: a ${width}×${height} image is not a whole number of pixels`);
  }
}

/** Throws when `threshold` is NaN, which no gray is below or above: the mask would be blank whatever the image. */
export function checkThreshold(caller: string, threshold: number): void {
  if (Number.isNaN(threshold)) throw new RangeError(`${caller}: the threshold is NaN, so no gray is below it`);
}

/** The gray an ordered dither compares against at dot (x, y): below it is ink. */
export function bayerCutoff(x: number, y: number, threshold: number): number {
  const m = BAYER_4X4[wrapPositive(y, 4) * 4 + wrapPositive(x, 4)]!;
  return (m + 0.5) * 16 + (threshold - DEFAULT_THRESHOLD);
}
