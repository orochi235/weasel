import type { GpuRect } from './types';

/** `rect` in whole pixels, each of its numbers truncated toward zero in bottom-left space, as GL takes a rect. */
export function truncateRect(rect: GpuRect): GpuRect {
  return { x: Math.trunc(rect.x), y: Math.trunc(rect.y), width: Math.trunc(rect.width), height: Math.trunc(rect.height) };
}

/** The scissor a backend applies for `rect`, as a fresh copy: `x`, `y`, `width` and `height` each truncated toward
 *  zero in bottom-left space, as GL's integer `scissor` takes them, and `null` for no scissor. Each backend reads
 *  this where it accepts a scissor and nothing downstream reads the caller's rect, which may be moved after. */
export function normalizeScissor(rect: GpuRect | null | undefined): GpuRect | null {
  return rect ? truncateRect(rect) : null;
}

/** `scissor` clamped to a `width` × `height` target, as the GPU applies it: `null` is the whole target, and a
 *  rect wholly off it clamps to no area at its nearest edge. */
export function clampScissor(scissor: GpuRect | null | undefined, width: number, height: number): GpuRect {
  const s = scissor ?? { x: 0, y: 0, width, height };
  const x0 = Math.min(width, Math.max(0, s.x));
  const y0 = Math.min(height, Math.max(0, s.y));
  const x1 = Math.max(x0, Math.min(width, s.x + s.width));
  const y1 = Math.max(y0, Math.min(height, s.y + s.height));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** Whether a clear under `scissor`, which ignores the viewport, can write no pixel of the target, so it leaves its
 *  mipmaps valid. A draw asks `drawIsEmpty`. */
export function scissorIsEmpty(scissor: GpuRect | null | undefined, width: number, height: number): boolean {
  const r = clampScissor(scissor, width, height);
  return r.width === 0 || r.height === 0;
}
