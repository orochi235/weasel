import { axesOf, type PerAxis } from './lensAim';
import type { LensSourceRequest } from './lensSource';

/** The most lens sides whose last bitmap a source keeps; past it, the longest unwritten is closed. */
export const MAX_CAPTURE_SIDES = 16;

/** A lens side, which keeps one capture at a time: its lens, its DPR, and whether it is compared. */
export const sideOf = <C>(r: LensSourceRequest<C>): string =>
  `${r.lensId}|${r.dpr}|${r.conditions !== null}`;

/** The bitmaps a source has handed out, one per lens side, each closed once the side's next one arrives, per the
 *  `LensCapture` contract. */
export function createCaptureSides() {
  const sides = new Map<string, ImageBitmap>();
  return {
    keep(side: string, bitmap: ImageBitmap): void {
      const previous = sides.get(side);
      sides.delete(side);
      sides.set(side, bitmap);
      if (previous && previous !== bitmap) previous.close();
      for (const [s, b] of sides) {
        if (sides.size <= MAX_CAPTURE_SIDES) break;
        b.close();
        sides.delete(s);
      }
    },
  };
}

/** A rectangle of backing px, snapped outward to whole px: what a capture crops. */
export interface PixelRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/** `r` grown outward to whole px, at least one each way. */
export function wholePixels(r: PixelRect): PixelRect {
  const sx = Math.floor(r.sx);
  const sy = Math.floor(r.sy);
  return {
    sx,
    sy,
    sw: Math.max(1, Math.ceil(r.sx + r.sw) - sx),
    sh: Math.max(1, Math.ceil(r.sy + r.sh) - sy),
  };
}

/** Where a lens `extent` CSS px long draws the first pixel of a capture aimed at `at`, on one axis, in its CSS px:
 *  on a whole device px at `dpr`, so every view of one capture lays it on the same pixels. */
export const captureOrigin = (extent: number, at: number, factor: number, dpr: number): number =>
  Math.round(Math.round(extent * dpr) / 2 - at * factor * dpr) / dpr;

/** How a lens enlarges an image: `aim` in the CSS px the image covers from its corner, `dpr` its canvas's density, which
 *  the context is scaled by. */
export interface Enlargement {
  aim: { x: number; y: number };
  factor: PerAxis;
  size: { width: number; height: number };
  dpr: number;
}

/** Draws the whole pixels of `image` that `region` touches, `k` of them to a CSS px, enlarged with smoothing off and
 *  placed by {@link captureOrigin}, as a capture of the same region is. */
export function drawEnlarged(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  region: PixelRect,
  k: { x: number; y: number },
  { aim, factor, size, dpr }: Enlargement,
): void {
  const { sx, sy, sw, sh } = wholePixels(region);
  const f = axesOf(factor);
  const x = captureOrigin(size.width, aim.x - sx / k.x, f.x, dpr);
  const y = captureOrigin(size.height, aim.y - sy / k.y, f.y, dpr);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, sx, sy, sw, sh, x, y, (sw / k.x) * f.x, (sh / k.y) * f.y);
}

/** `rect` of `images` drawn one over another, bottom first, as one bitmap: a stack's layers as it presents them.
 *  `doc` makes the canvas they are drawn together on, the global document when absent; one image needs none. */
export async function captureRect(
  doc: Document | undefined,
  images: readonly CanvasImageSource[],
  rect: PixelRect,
): Promise<ImageBitmap | null> {
  const { sx, sy, sw, sh } = rect;
  if (images.length === 1) return createImageBitmap(images[0] as ImageBitmapSource, sx, sy, sw, sh);
  const canvas = (doc ?? document).createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  for (const image of images) ctx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
  return createImageBitmap(canvas);
}
