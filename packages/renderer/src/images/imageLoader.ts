/**
 * How the image cache turns a `src` into a bitmap. A raster decodes through an `<img>` where
 * the realm has one, and through `fetch` and `createImageBitmap` where it does not, as in a
 * worker. A vector source needs an `<img>` to draw from, so only a window rasterizes one.
 */
import type { ImageRasterSize } from './imageCache';
import { maxImageTextureSide } from '../cache/GLImageCache';

/** One vector raster may hold at most 64MB of RGBA. */
export const MAX_VECTOR_RASTER_PIXELS = 4096 * 4096;

/** Turns `src` into a bitmap. `size` is absent for the first load, which decodes at natural
 *  size; a vector source is asked again at each size it is drawn at. */
export type ImageLoader = (src: string, size?: ImageRasterSize) => Promise<ImageBitmap>;

// CSS default object size, as `kit:svg` measures a viewBox-only SVG.
const FALLBACK_WIDTH = 300;
const FALLBACK_HEIGHT = 150;

/** True when `src` names SVG — a `data:image/svg+xml` URI, or a URL whose path
 *  ends in `.svg`/`.svgz`. Such sources re-rasterize at the size they are drawn
 *  at; everything else decodes once. A `blob:` URL carries no type and counts
 *  as raster. */
export function isVectorImageSrc(src: string): boolean {
  if (/^data:image\/svg\+xml[;,]/i.test(src)) return true;
  if (/^(data|blob):/i.test(src)) return false;
  return /\.svgz?$/i.test(src.replace(/[?#].*$/, ''));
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

// Drawing the SVG into a canvas rasterizes it at the requested size.
async function rasterizeVector(img: HTMLImageElement, { width, height }: ImageRasterSize): Promise<ImageBitmap> {
  const canvas: OffscreenCanvas | HTMLCanvasElement = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement('canvas'), { width, height });
  const c2d = canvas.getContext('2d') as CanvasDrawImage | null;
  if (!c2d) throw new Error('weasel imageCache: no 2D context to rasterize an SVG');
  c2d.drawImage(img, 0, 0, width, height);
  return createImageBitmap(canvas);
}

/** A vector's first raster: its declared size, scaled down to fit the texture side and
 *  {@link MAX_VECTOR_RASTER_PIXELS} as every later raster is. */
export function firstVectorRasterSize(width: number, height: number): ImageRasterSize {
  const side = maxImageTextureSide();
  const scale = Math.min(1, side / width, side / height, Math.sqrt(MAX_VECTOR_RASTER_PIXELS / (width * height)));
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}

/** `fetch` with CORS and no credentials, which is what `crossOrigin = 'anonymous'` asks of an `<img>`. */
async function fetchRaster(src: string): Promise<ImageBitmap> {
  const response = await fetch(src, { mode: 'cors', credentials: 'same-origin' });
  if (!response.ok) throw new Error(`weasel imageCache: ${src} answered ${response.status}`);
  return createImageBitmap(await response.blob());
}

/** The cache's own loader: what {@link setImageLoader} replaces, and what a replacement can
 *  fall back on for the sources it does not handle itself. */
export const loadImageBitmap: ImageLoader = async (src, size) => {
  if (typeof createImageBitmap === 'undefined') {
    throw new Error('weasel imageCache: no image decoder in this environment');
  }
  const hasImg = typeof Image !== 'undefined';
  if (isVectorImageSrc(src)) {
    const vector = await decodeVector(src);
    return vector.rasterize(size ?? firstVectorRasterSize(vector.natural.width, vector.natural.height));
  }
  return hasImg ? createImageBitmap(await decodeImage(src)) : fetchRaster(src);
};
