/**
 * The Pixel grid readout: lines on the boundaries between a Pixels lens's
 * enlarged capture pixels, and a tint on each pixel that is a blend of its
 * neighbors, which is where an edge falls between two pixels.
 */
import { clearCell } from '../sources/frameCell';
import { axesOf, type PerAxis } from '../sources/lensAim';
import type { LensSourceKind, LoupePoint } from './lensTypes';

/** The smallest enlargement, in CSS px per captured pixel, at which a grid reads as one. */
export const GRID_MIN_FACTOR = 8;

/** What the Grid toggle says when its lens cannot draw one: `gridFits` wants Pixels at a zoom of
 *  `GRID_MIN_FACTOR` per captured pixel, the lens's factor over the capture's DPR. */
export const GRID_NEEDS = `Grid needs Pixels at ${GRID_MIN_FACTOR}× per captured pixel (zoom ÷ DPR)`;

/** What the Grid toggle says in Difference, which draws no grid at any zoom. */
export const GRID_NOT_IN_DIFFERENCE = 'Grid does not show in Difference';

const LINE_ALPHA = 0.3;
const TINT_ALPHA = 0.35;

/** Captured pixels per host px: one number, or one per axis for a capture whose pixels are not square. */
export type GridDensity = PerAxis;

/** Whether a lens showing `shown` at `factor`, with a capture at `dpr`, has a grid to draw: its smaller step fits. */
export function gridFits(shown: LensSourceKind | null, factor: PerAxis, dpr: GridDensity): boolean {
  const f = axesOf(factor);
  const { x, y } = axesOf(dpr);
  return shown === 'pixels' && Math.min(f.x / x, f.y / y) >= GRID_MIN_FACTOR;
}

/** `bitmap`'s pixels, drawn nearest-neighbor at `size` (its own by default), or null where there is no canvas to read them with. */
export function readBitmap(
  bitmap: ImageBitmap,
  size: { width: number; height: number } = bitmap,
  doc: Document = document,
  mirrored?: { x: boolean; y: boolean },
): ImageData | null {
  const canvas = doc.createElement('canvas');
  canvas.width = Math.max(1, size.width);
  canvas.height = Math.max(1, size.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  if (mirrored?.x || mirrored?.y) {
    ctx.translate(mirrored.x ? canvas.width : 0, mirrored.y ? canvas.height : 0);
    ctx.scale(mirrored.x ? -1 : 1, mirrored.y ? -1 : 1);
  }
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/** Along one axis, whether `p` lies strictly between `a` and `b`, more than `tol` from each, in a channel. */
const between = (a: number, p: number, b: number, tol: number): boolean =>
  p - Math.min(a, b) > tol && Math.max(a, b) - p > tol;

/** A channel two neighbors and a pixel agree on, within `tol`: nothing to blend there. */
const flat = (a: number, p: number, b: number, tol: number): boolean =>
  Math.abs(a - p) <= tol && Math.abs(b - p) <= tol;

/**
 * Which pixels of `img` are a blend: 1 where a pixel lies strictly between its
 * two opposite neighbors, on either axis, by more than `tolerance`, in every
 * channel that differs between them: alpha, and each color premultiplied by it. A channel the neighbors agree on
 * counts as met, so a blend of two colors sharing one is still found. A pixel
 * on the image's edge has no neighbors on that axis.
 */
export function softEdgeMask(img: ImageData, tolerance = 8): Uint8Array {
  const { width, height, data } = img;
  const mask = new Uint8Array(width * height);
  // Color premultiplied by alpha, and alpha itself, so an edge antialiased only in alpha is a blend too.
  const at = (x: number, y: number, c: number) => {
    const i = (y * width + x) * 4;
    const alpha = data[i + 3] as number;
    return c === 3 ? alpha : ((data[i + c] as number) * alpha) / 255;
  };
  const blended = (x: number, y: number, dx: number, dy: number): boolean => {
    let strict = false;
    for (let c = 0; c < 4; c += 1) {
      const a = at(x - dx, y - dy, c);
      const p = at(x, y, c);
      const b = at(x + dx, y + dy, c);
      if (between(a, p, b, tolerance)) strict = true;
      else if (!flat(a, p, b, tolerance)) return false;
    }
    return strict;
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const across = x > 0 && x < width - 1 && blended(x, y, 1, 0);
      const down = y > 0 && y < height - 1 && blended(x, y, 0, 1);
      if (across || down) mask[y * width + x] = 1;
    }
  }
  return mask;
}

/** Where a grid is drawn, in the CSS px of a context already scaled to the screen. */
export interface PixelGridView {
  /** CSS px per host px, per axis where they differ: each captured pixel is `factor / dpr` wide. */
  factor: PerAxis;
  /** Captured pixels per host px, per axis where they differ. */
  dpr: GridDensity;
  /** Where the capture's first pixel begins. */
  origin: LoupePoint;
  /** The capture's width in pixels, which is the mask's row length. */
  columns: number;
  /** The capture's height in pixels. */
  rows: number;
  /** The area to draw into. */
  size: { width: number; height: number };
}

/**
 * Clears `ctx`'s whole canvas and, at `GRID_MIN_FACTOR` and up, draws a line on each
 * boundary of the capture's pixels and tints each pixel `mask` marks.
 */
export function drawPixelGrid(
  ctx: CanvasRenderingContext2D,
  view: PixelGridView,
  mask: Uint8Array | null,
  colors: { line: string; tint: string },
): void {
  const { factor, dpr, origin, columns, rows, size } = view;
  // The whole canvas, in device px: rounded up from `size`, its last column can hold a line too.
  clearCell(ctx);
  const density = axesOf(dpr);
  const f = axesOf(factor);
  const stepX = f.x / density.x;
  const stepY = f.y / density.y;
  if (!gridFits('pixels', factor, dpr)) return;
  const first = (from: number, at: number, step: number) =>
    Math.max(0, Math.ceil((from - at) / step));
  ctx.save();
  if (mask && columns > 0) {
    ctx.globalAlpha = TINT_ALPHA;
    ctx.fillStyle = colors.tint;
    const last = (to: number, at: number, n: number, step: number) =>
      Math.min(n - 1, Math.floor((to - at) / step));
    for (
      let j = Math.max(0, Math.floor(-origin.y / stepY));
      j <= last(size.height, origin.y, rows, stepY);
      j += 1
    ) {
      for (
        let i = Math.max(0, Math.floor(-origin.x / stepX));
        i <= last(size.width, origin.x, columns, stepX);
        i += 1
      ) {
        if (mask[j * columns + i])
          ctx.fillRect(origin.x + i * stepX, origin.y + j * stepY, stepX, stepY);
      }
    }
  }
  ctx.globalAlpha = LINE_ALPHA;
  ctx.strokeStyle = colors.line;
  ctx.lineWidth = 1;
  // The capture's extent in the area: no line crosses where it has no pixels.
  const left = Math.max(0, origin.x);
  const top = Math.max(0, origin.y);
  const right = Math.min(size.width, origin.x + columns * stepX);
  const bottom = Math.min(size.height, origin.y + rows * stepY);
  ctx.beginPath();
  if (right >= left && bottom >= top) {
    for (let i = first(0, origin.x, stepX); i <= columns && origin.x + i * stepX <= right; i += 1) {
      ctx.moveTo(origin.x + i * stepX, top);
      ctx.lineTo(origin.x + i * stepX, bottom);
    }
    for (let j = first(0, origin.y, stepY); j <= rows && origin.y + j * stepY <= bottom; j += 1) {
      ctx.moveTo(left, origin.y + j * stepY);
      ctx.lineTo(right, origin.y + j * stepY);
    }
  }
  ctx.stroke();
  ctx.restore();
}
