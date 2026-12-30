/**
 * How the image cache turns a `src` into a bitmap. A raster decodes through an `<img>` where
 * the realm has one, and through `fetch` and `createImageBitmap` where it does not, as in a
 * worker. A vector source needs an `<img>` to draw from, so only a window rasterizes one.
 */
import type { ImageRasterSize } from './imageCache';
import { firstVectorScale, vectorRasterSize } from './vectorRaster';

/** A bitmap with the size its source declares, which a bitmap scaled or capped does not show. */
export interface LoadedImage {
  bitmap: ImageBitmap;
  natural: ImageRasterSize;
}

/** Turns `src` into a bitmap. `size` is absent for the first load, which decodes at natural
 *  size; a vector source is asked again at each size it is drawn at. A bare bitmap answering
 *  the first load is taken to be at natural size. */
export type ImageLoader = (src: string, size?: ImageRasterSize) => Promise<ImageBitmap | LoadedImage>;

// CSS default object size, as `kit:svg` measures a viewBox-only SVG.
const FALLBACK_WIDTH = 300;
const FALLBACK_HEIGHT = 150;

/** True when `src` names SVG — a `data:image/svg+xml` URI, or a URL whose path
 *  ends in `.svg`/`.svgz`. Such sources re-rasterize at the size they are drawn
 *  at; everything else decodes once. A `blob:` URL carries no type and counts
 *  as raster. */
export function isVectorImageSrc(src: string): boolean {
  // The header alone, so a long `data:` URI is never parsed, read as a browser reads it: the URL parser skips leading
  // spaces and control characters and drops tabs and newlines, and a media type is trimmed.
  const end = src.search(/[;,]/);
  const header = (end < 0 ? src : src.slice(0, end)).replace(/^[^!-\uffff]+|[\t\n\r]/g, '');
  if (/^data: *image\/svg\+xml *$/i.test(header)) return end >= 0;
  if (/^(data|blob):/i.test(header)) return false;
  try {
    const path = new URL(src, 'https://base.invalid/').pathname;
    const end = path.slice(-15).replace(/%([0-7][0-9a-f])/gi, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
    return /\.svgz?$/i.test(end);
  } catch {
    return false;
  }
}

async function decodeImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  return img;
}

/** Decode an SVG and retain the element for as long as its owner needs to rasterize it. */
export async function decodeVector(src: string) {
  if (typeof Image === 'undefined') throw new Error('weasel imageCache: an SVG source needs a window to rasterize it');
  const img = await decodeImage(src);
  return {
    natural: { width: img.naturalWidth || FALLBACK_WIDTH, height: img.naturalHeight || FALLBACK_HEIGHT },
    rasterize: (size: ImageRasterSize) => rasterizeVector(img, size),
  };
}

async function rasterizeVector(img: HTMLImageElement, size: ImageRasterSize): Promise<ImageBitmap> {
  return createImageBitmap(rasterizeImageElement(img, size));
}

/** Draw an image element into a pixel-backed source at the requested size. */
export function rasterizeImageElement(img: HTMLImageElement, { width, height }: ImageRasterSize): OffscreenCanvas | HTMLCanvasElement {
  const canvas: OffscreenCanvas | HTMLCanvasElement = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(width, height)
    : Object.assign(img.ownerDocument.createElement('canvas'), { width, height });
  const c2d = canvas.getContext('2d') as CanvasDrawImage | null;
  if (!c2d) throw new Error('weasel imageCache: no 2D context to rasterize an SVG');
  c2d.drawImage(img, 0, 0, width, height);
  return canvas;
}

/** `fetch` with CORS and no credentials, which is what `crossOrigin = 'anonymous'` asks of an `<img>`. */
async function fetchRaster(src: string): Promise<ImageBitmap> {
  const response = await fetch(src, { mode: 'cors', credentials: 'same-origin' });
  if (!response.ok) throw new Error(`weasel imageCache: ${src} answered ${response.status}`);
  return createImageBitmap(await response.blob());
}

/** The cache's own loader: what {@link setImageLoader} replaces, and what a replacement can
 *  fall back on for the sources it does not handle itself. Answers an SVG as a {@link LoadedImage}. */
export const loadImageBitmap: ImageLoader = async (src, size) => {
  if (typeof createImageBitmap === 'undefined') {
    throw new Error('weasel imageCache: no image decoder in this environment');
  }
  const hasImg = typeof Image !== 'undefined';
  if (isVectorImageSrc(src)) {
    const vector = await decodeVector(src);
    const { natural } = vector;
    return { bitmap: await vector.rasterize(size ?? vectorRasterSize(natural, firstVectorScale(natural))), natural };
  }
  return hasImg ? createImageBitmap(await decodeImage(src)) : fetchRaster(src);
};
