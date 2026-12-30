import type { Point, Rect } from '@weasel-js/geom';
import { type Affine, applyAffine, composeAffine, invertAffine } from '../placement';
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
 *  placed by {@link captureOrigin}, as a capture of the same region is. With `clip`, a rect of `image`'s px, only what
 *  lies inside it. */
export function drawEnlarged(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  region: PixelRect,
  k: { x: number; y: number },
  { aim, factor, size, dpr }: Enlargement,
  clip?: PixelRect,
): void {
  const { sx, sy, sw, sh } = wholePixels(region);
  const f = axesOf(factor);
  const x = captureOrigin(size.width, aim.x - sx / k.x, f.x, dpr);
  const y = captureOrigin(size.height, aim.y - sy / k.y, f.y, dpr);
  ctx.imageSmoothingEnabled = false;
  if (clip) {
    ctx.save();
    ctx.beginPath();
    const kx = f.x / k.x;
    const ky = f.y / k.y;
    ctx.rect(x + (clip.sx - sx) * kx, y + (clip.sy - sy) * ky, clip.sw * kx, clip.sh * ky);
    ctx.clip();
  }
  ctx.drawImage(image, sx, sy, sw, sh, x, y, (sw / k.x) * f.x, (sh / k.y) * f.y);
  if (clip) ctx.restore();
}

/** The whole px of `rect`, a rect of an image's px, that `toImage` reaches from the upright rect `from` of the px it
 *  maps, inside `within`. */
function reachedFrom(toImage: Affine, from: Rect, within: PixelRect): PixelRect | null {
  const pts = [
    applyAffine(toImage, { x: from.x, y: from.y }),
    applyAffine(toImage, { x: from.x + from.width, y: from.y }),
    applyAffine(toImage, { x: from.x, y: from.y + from.height }),
    applyAffine(toImage, { x: from.x + from.width, y: from.y + from.height }),
  ];
  const left = Math.max(within.sx, Math.floor(Math.min(...pts.map((p) => p.x))));
  const top = Math.max(within.sy, Math.floor(Math.min(...pts.map((p) => p.y))));
  const right = Math.min(within.sx + within.sw, Math.ceil(Math.max(...pts.map((p) => p.x))));
  const bottom = Math.min(within.sy + within.sh, Math.ceil(Math.max(...pts.map((p) => p.y))));
  if (!(right > left && bottom > top)) return null;
  return { sx: left, sy: top, sw: right - left, sh: bottom - top };
}

/** Draws `image`, whose px `toImage` maps host px to, onto a context whose transform is `toContext` from host px,
 *  with smoothing off, only inside `shown`, a rect of `image`'s px, and only what `patch`, a rect of host px, needs. */
function drawThrough(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  toImage: Affine,
  toContext: Affine,
  shown: PixelRect,
  patch: Rect,
  clip?: readonly Point[],
): void {
  const fromImage = invertAffine(toImage);
  const reached = fromImage && reachedFrom(toImage, patch, shown);
  if (!fromImage || !reached) return;
  const m = composeAffine(toContext, fromImage);
  ctx.save();
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
  ctx.beginPath();
  const first = clip?.at(0);
  if (first && clip) {
    ctx.moveTo(first.x, first.y);
    for (const point of clip.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.closePath();
  } else {
    ctx.rect(shown.sx, shown.sy, shown.sw, shown.sh);
  }
  ctx.clip();
  ctx.imageSmoothingEnabled = false;
  const { sx, sy, sw, sh } = reached;
  ctx.drawImage(image, sx, sy, sw, sh, sx, sy, sw, sh);
  ctx.restore();
}

/** Enlarges the pixels of an image the page mirrors or turns about `aim`, in the orientation the page shows them, into
 *  a lens: `toImage` maps host px to the image's px, and only `shown`, a rect of the image's px, is read. */
export function drawTurned(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  toImage: Affine,
  shown: PixelRect,
  { aim, factor, size, dpr }: Enlargement,
  clip?: readonly Point[],
): void {
  const f = axesOf(factor);
  const toLens: Affine = {
    a: f.x * dpr,
    b: 0,
    c: 0,
    d: f.y * dpr,
    e: (size.width / 2 - aim.x * f.x) * dpr,
    f: (size.height / 2 - aim.y * f.y) * dpr,
  };
  const span = { width: size.width / f.x, height: size.height / f.y };
  drawThrough(
    ctx,
    image,
    toImage,
    toLens,
    shown,
    {
      x: aim.x - span.width / 2,
      y: aim.y - span.height / 2,
      ...span,
    },
    clip,
  );
}

/** A capture of the pixels of an image the page mirrors or turns, laid in the orientation the page shows them: `k`
 *  of its px to a host px on each axis, its top left at `origin` in host px. */
export interface TurnedCapture {
  bitmap: ImageBitmap;
  k: { x: number; y: number };
  origin: { x: number; y: number };
}

/** The `span` of host px about `aim` of an image `toImage` maps host px to, as a bitmap in the orientation the page
 *  shows it, at one bitmap px per image px. Its grid lies on the image's, so a mirror or a quarter turn copies whole
 *  px; nothing outside `shown`, a rect of the image's px, is copied. */
export async function captureTurned(
  doc: Document | undefined,
  image: CanvasImageSource,
  toImage: Affine,
  shown: PixelRect,
  aim: { x: number; y: number },
  span: { width: number; height: number },
  clip?: readonly Point[],
): Promise<TurnedCapture | null> {
  const fromImage = invertAffine(toImage);
  if (!fromImage) return null;
  const k = { x: Math.hypot(toImage.a, toImage.b), y: Math.hypot(toImage.c, toImage.d) };
  // Where the image's own corner lands, in bitmap px: the bitmap's grid starts on the same fraction.
  const corner = applyAffine(fromImage, { x: 0, y: 0 });
  const start = (from: number, scale: number, phase: number) => {
    const frac = phase * scale - Math.floor(phase * scale);
    return Math.floor(from * scale - frac) + frac;
  };
  const ox = start(aim.x - span.width / 2, k.x, corner.x);
  const oy = start(aim.y - span.height / 2, k.y, corner.y);
  const sw = Math.max(1, Math.ceil((aim.x + span.width / 2) * k.x - ox));
  const sh = Math.max(1, Math.ceil((aim.y + span.height / 2) * k.y - oy));
  const canvas = (doc ?? document).createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const toBitmap: Affine = { a: k.x, b: 0, c: 0, d: k.y, e: -ox, f: -oy };
  drawThrough(
    ctx,
    image,
    toImage,
    toBitmap,
    shown,
    {
      x: ox / k.x,
      y: oy / k.y,
      width: sw / k.x,
      height: sh / k.y,
    },
    clip,
  );
  return { bitmap: await createImageBitmap(canvas), k, origin: { x: ox / k.x, y: oy / k.y } };
}

/** `rect` of `images` drawn one over another, bottom first, as one bitmap: a stack's layers as it presents them.
 *  With `clip`, a rect of the images' px, only what lies inside it, the rest left clear. `doc` makes the canvas they
 *  are drawn together on, the global document when absent; one image with no clip needs none. */
export async function captureRect(
  doc: Document | undefined,
  images: readonly CanvasImageSource[],
  rect: PixelRect,
  clip?: PixelRect,
): Promise<ImageBitmap | null> {
  const { sx, sy, sw, sh } = rect;
  if (images.length === 1 && !clip) {
    return createImageBitmap(images[0] as ImageBitmapSource, sx, sy, sw, sh);
  }
  const canvas = (doc ?? document).createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  if (clip) {
    ctx.beginPath();
    ctx.rect(clip.sx - sx, clip.sy - sy, clip.sw, clip.sh);
    ctx.clip();
  }
  for (const image of images) ctx.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
  return createImageBitmap(canvas);
}
