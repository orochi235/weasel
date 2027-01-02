/**
 * The Difference view: which pixels of two captures differ, and how a lens
 * draws that enlarged about its reticle.
 */

import { captureOrigin } from '../sources/captureRect';
import { axesOf } from '../sources/lensAim';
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

function slotCapture(capture: LensCapture, factor: number) {
  const { bitmap, box, at, mirrored } = capture;
  const drawn = axesOf(capture.drawn ?? factor);
  const width = box.width * drawn.x;
  const height = box.height * drawn.y;
  return {
    capture,
    drawn,
    width,
    height,
    at: { x: at.x * drawn.x, y: at.y * drawn.y },
    mirrored,
    density: { x: bitmap.width / width, y: bitmap.height / height },
  };
}

function pixelsOf(
  doc: Document,
  shot: ReturnType<typeof slotCapture>,
  density: { x: number; y: number },
): ImageData | null {
  return readBitmap(
    shot.capture.bitmap,
    {
      width: Math.round(shot.width * density.x),
      height: Math.round(shot.height * density.y),
    },
    doc,
    shot.capture.mirrored,
  );
}

function gridPoint(
  shot: ReturnType<typeof slotCapture>,
  image: ImageData,
  density: { x: number; y: number },
): { x: number; y: number } {
  const x = Math.round(shot.at.x * density.x);
  const y = Math.round(shot.at.y * density.y);
  return {
    x: shot.mirrored?.x ? image.width - x : x,
    y: shot.mirrored?.y ? image.height - y : y,
  };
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

/** The parts of `a` and `b` that cover the same slot px, lined up by each capture's reticle, and where their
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
 * canvas to read or draw them with, leaving `canvas` cleared. Each capture is oriented as the lens draws it.
 */
export function paintDifference(
  canvas: HTMLCanvasElement,
  base: LensCapture,
  compared: LensCapture,
  view: DifferenceView,
): number | null {
  const doc = canvas.ownerDocument;
  const first = slotCapture(base, view.factor);
  const second = slotCapture(compared, view.factor);
  const density = {
    x: Math.max(first.density.x, second.density.x),
    y: Math.max(first.density.y, second.density.y),
  };
  const a = pixelsOf(doc, first, density);
  const b = pixelsOf(doc, second, density);
  if (!a || !b) {
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    return null;
  }
  const at = gridPoint(first, a, density);
  const aligned = alignedPixels(a, at, b, gridPoint(second, b, density), { x: 1, y: 1 });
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
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  const scale = { x: sd / density.x, y: sd / density.y };
  const baseX = at.x + aligned.left;
  const baseY = at.y + aligned.top;
  const origX = captureOrigin(width, base.at.x, first.drawn.x * sd, 1);
  const origY = captureOrigin(height, base.at.y, first.drawn.y * sd, 1);
  const x = (base.mirrored?.x ? width - origX - a.width * scale.x : origX) + baseX * scale.x;
  const y = (base.mirrored?.y ? height - origY - a.height * scale.y : origY) + baseY * scale.y;
  ctx.drawImage(diff, x, y, image.width * scale.x, image.height * scale.y);
  return changed;
}
