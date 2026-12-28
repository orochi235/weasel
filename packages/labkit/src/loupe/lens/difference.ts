/**
 * The Difference view: which pixels of two captures differ, and how a lens
 * draws that enlarged about its reticle.
 */

import { captureOrigin } from '../sources/captureRect';
import { axesOf, mirrorTransform } from '../sources/lensAim';
import type { LensCapture } from '../sources/lensSource';
import { readBitmap } from './pixelGrid';

/** What `diffPixels` produces. */
export interface DiffResult {
  image: ImageData;
  /** How many pixels differ. */
  changed: number;
}

/** How `diffPixels` decides and draws a difference. */
export interface DiffOptions {
  /** The largest difference in any one channel still counted as the same. Default 0. */
  tolerance?: number;
  /** The color a differing pixel is lit in. Default magenta. */
  lit?: readonly [number, number, number];
  /** What an unchanged pixel's alpha is multiplied by. Default 0.25. */
  dim?: number;
}

const MAGENTA = [255, 0, 255] as const;

/** `a` with every pixel that differs from `b` lit and the rest dimmed. The two must be the same size. */
export function diffPixels(a: ImageData, b: ImageData, opts: DiffOptions = {}): DiffResult {
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(`diffPixels: size ${a.width}×${a.height} against ${b.width}×${b.height}`);
  }
  const { tolerance = 0, lit = MAGENTA, dim = 0.25 } = opts;
  const out = new Uint8ClampedArray(a.data.length);
  let changed = 0;
  for (let i = 0; i < out.length; i += 4) {
    let differs = false;
    for (let c = 0; c < 4; c += 1) {
      if (Math.abs((a.data[i + c] as number) - (b.data[i + c] as number)) > tolerance)
        differs = true;
    }
    if (differs) {
      changed += 1;
      out[i] = lit[0];
      out[i + 1] = lit[1];
      out[i + 2] = lit[2];
      out[i + 3] = 255;
    } else {
      out[i] = a.data[i] as number;
      out[i + 1] = a.data[i + 1] as number;
      out[i + 2] = a.data[i + 2] as number;
      out[i + 3] = Math.round((a.data[i + 3] as number) * dim);
    }
  }
  return { image: new ImageData(out, a.width, a.height), changed };
}

function densityOf({ bitmap, box }: LensCapture): { x: number; y: number } {
  return { x: bitmap.width / box.width, y: bitmap.height / box.height };
}

/** The capture on the comparison grid, enlarged nearest-neighbor where it was taken at fewer pixels. */
function pixelsOf(
  doc: Document,
  capture: LensCapture,
  density: { x: number; y: number },
): ImageData | null {
  return readBitmap(
    capture.bitmap,
    {
      width: Math.round(capture.box.width * density.x),
      height: Math.round(capture.box.height * density.y),
    },
    doc,
  );
}

/** Where a lens draws, and how far it enlarges. */
export interface DifferenceView {
  /** The interior, in CSS px. */
  size: { width: number; height: number };
  /** How far a capture that names no `drawn` of its own is enlarged. */
  factor: number;
  /** The screen's device px per CSS px, which the canvas is sized for. Defaults to the window's. */
  density?: number;
}

/** The `width`×`height` block of `image` from (`x`, `y`). */
function cropOf(image: ImageData, x: number, y: number, width: number, height: number): ImageData {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row += 1) {
    const from = ((y + row) * image.width + x) * 4;
    out.set(image.data.subarray(from, from + width * 4), row * width * 4);
  }
  return new ImageData(out, width, height);
}

/** The parts of `a` and `b` that cover the same host px, lined up by each capture's reticle, and where their
 *  top-left pixel lies from the reticle, in pixels on the comparison grid. Null where they share none. */
export function alignedPixels(
  a: ImageData,
  aAt: { x: number; y: number },
  b: ImageData,
  bAt: { x: number; y: number },
  density: { x: number; y: number },
): { a: ImageData; b: ImageData; left: number; top: number } | null {
  const ax = Math.round(aAt.x * density.x);
  const ay = Math.round(aAt.y * density.y);
  const bx = Math.round(bAt.x * density.x);
  const by = Math.round(bAt.y * density.y);
  // Subtracted from 0, not negated, so a reticle at the edge gives 0 rather than -0.
  const left = 0 - Math.min(ax, bx);
  const top = 0 - Math.min(ay, by);
  const width = Math.min(a.width - ax, b.width - bx) - left;
  const height = Math.min(a.height - ay, b.height - by) - top;
  if (width <= 0 || height <= 0) return null;
  return {
    a: cropOf(a, ax + left, ay + top, width, height),
    b: cropOf(b, bx + left, by + top, width, height),
    left,
    top,
  };
}

/**
 * Draws the difference of `base` and `compared` into `canvas`, `factor` times
 * its CSS size about the reticle. Two captures are compared at the finer density on each axis, pixel against the pixel at the same
 * place from each one's reticle, over the part both cover. Returns how many pixels differ, or null where there is no 2D
 * canvas to read or draw them with, leaving `canvas` cleared. The canvas is mirrored where the captures' lens is.
 */
export function paintDifference(
  canvas: HTMLCanvasElement,
  base: LensCapture,
  compared: LensCapture,
  view: DifferenceView,
): number | null {
  const doc = canvas.ownerDocument;
  const da = densityOf(base);
  const db = densityOf(compared);
  const density = { x: Math.max(da.x, db.x), y: Math.max(da.y, db.y) };
  const a = pixelsOf(doc, base, density);
  const b = pixelsOf(doc, compared, density);
  if (!a || !b) {
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    return null;
  }
  const aligned = alignedPixels(a, base.at, b, compared.at, density);
  if (!aligned) {
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    return 0;
  }
  const { image, changed } = diffPixels(aligned.a, aligned.b);
  const diff = doc.createElement('canvas');
  diff.width = image.width;
  diff.height = image.height;
  diff.getContext('2d')?.putImageData(image, 0, 0);

  const sd = view.density ?? doc.defaultView?.devicePixelRatio ?? 1;
  const width = Math.max(1, Math.round(view.size.width * sd));
  const height = Math.max(1, Math.round(view.size.height * sd));
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  canvas.style.transform = base.mirrored ? mirrorTransform(base.mirrored) : '';
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  const drawn = axesOf(base.drawn ?? view.factor);
  const scale = { x: (drawn.x * sd) / density.x, y: (drawn.y * sd) / density.y };
  const baseX = Math.round(base.at.x * density.x) + aligned.left;
  const baseY = Math.round(base.at.y * density.y) + aligned.top;
  const x = captureOrigin(width, base.at.x, drawn.x * sd, 1) + baseX * scale.x;
  const y = captureOrigin(height, base.at.y, drawn.y * sd, 1) + baseY * scale.y;
  ctx.drawImage(diff, x, y, image.width * scale.x, image.height * scale.y);
  return changed;
}
