import type { GpuDevice, GpuPassDesc } from './gpu/types';
import type { RenderTarget } from './rendererTypes';
import type { Rect } from '@weasel-js/geom';

/** A CSS length as whole device pixels: the size of a buffer of its own, which core sizes a canvas by too. */
function bufferSide(css: number, dpr: number): number {
  return Math.round(css * dpr);
}

/** How far from a half, in device pixels, an edge still counts as on it. Absolute, never scaled by the edge: an edge
 *  summed from operands that nearly cancel (a negative origin plus a width) carries their error, near 1e-14 at
 *  everyday coordinates and under 1e-9 at a million pixels, while the result can be as small as 0.5. 1e-6 sits well
 *  above that error and far below anything visible, and one tolerance for all four edges rounds a shared edge alike
 *  whichever tile's sum produced it. */
const TIE_TOLERANCE = 1e-6;

/** A tie float error moved off the half counts as one, so tiles meeting at an edge round it alike. */
function roundTileEdge(edge: number): number {
  const half = Math.floor(edge) + 0.5;
  const atTie = Math.abs(edge - half) <= TIE_TOLERANCE;
  return Math.round(atTie ? half : edge);
}

/** A renderer's rect in device pixels, top-left origin, for a CSS size of
 *  `widthCss` x `heightCss` placed by `target`. A tile rounds its edges rather
 *  than its size, so two that share a CSS edge share a device one; with no
 *  target it is the canvas `sizeCanvas` made. */
export function deviceRectFor(
  target: RenderTarget | null, widthCss: number, heightCss: number, dpr: number,
): Rect {
  if (!target) return { x: 0, y: 0, width: bufferSide(widthCss, dpr), height: bufferSide(heightCss, dpr) };
  const { x: ox, y: oy } = target.origin;
  const x = roundTileEdge(ox * dpr);
  const y = roundTileEdge(oy * dpr);
  const width = roundTileEdge((ox + widthCss) * dpr) - x;
  return { x, y, width, height: roundTileEdge((oy + heightCss) * dpr) - y };
}

export interface CanvasPass extends GpuPassDesc {
  /** The visible window in logical frame pixels, if the physical buffer clips the frame. */
  window?: Rect;
  /** The logical frame's original bottom-left origin in the physical buffer. */
  fragOrigin?: readonly [number, number];
}

/** The canvas pass a renderer at `device` draws in: its rect as GL addresses
 *  it, from the buffer's bottom left, scissored to it when a `target` says it
 *  shares the drawing buffer. Begun anew each frame, because a co-tenant on the
 *  same context moves viewport and scissor between frames. */
export function canvasPassFor(
  device: Rect, target: RenderTarget | null, gpu: Pick<GpuDevice, 'canvasSize'>,
): CanvasPass {
  const { x, y, width, height } = device;
  if (!target) return { target: null, viewport: { x: 0, y: 0, width, height }, scissor: null };
  const size = gpu.canvasSize();
  const bottom = size.height - y - height;
  if (x >= 0 && bottom >= 0 && x + width <= size.width && bottom + height <= size.height) {
    const rect = { x, y: bottom, width, height };
    return { target: null, viewport: rect, scissor: rect };
  }
  const clamp = (value: number, limit: number) => Math.max(0, Math.min(limit, value));
  const left = clamp(x, size.width), low = clamp(bottom, size.height);
  const right = clamp(x + width, size.width), high = clamp(bottom + height, size.height);
  const viewport = { x: left, y: low, width: right - left, height: high - low };
  return {
    target: null, viewport, scissor: viewport,
    window: { x: left - x, y: bottom + height - high, width: viewport.width, height: viewport.height },
    fragOrigin: [x, bottom],
  };
}

/** The most device pixels to the CSS pixel, up to `dpr`, that keep a buffer of this CSS size inside `most`. */
function dprWithin(width: number, height: number, dpr: number, most: { width: number; height: number }): number {
  return Math.min(dpr, most.width / width, most.height / height);
}

/** Size a canvas's drawing buffer for a CSS size at `dpr`, or at the most below it the device can draw, so a canvas too
 *  large for the GPU shows its whole picture at a lower resolution. Answers the density the buffer has. */
export function sizeCanvas(
  canvas: HTMLCanvasElement | OffscreenCanvas, gpu: GpuDevice, width: number, height: number, dpr: number,
): number {
  const side = gpu.limits.maxRenderTargetSize ?? Infinity;
  let density = dprWithin(width, height, dpr, { width: side, height: side });
  for (;;) {
    canvas.width = bufferSide(width, density);
    canvas.height = bufferSide(height, density);
    gpu.canvasResized();
    const given = gpu.canvasSize();
    // A WebGL context can give less than its limits allow, as when memory is short; a lost one gives nothing.
    const short = given.width < canvas.width || given.height < canvas.height;
    if (!short || !(given.width > 0 && given.height > 0)) return density;
    density = dprWithin(width, height, density, given);
  }
}
