import type { GpuRect } from './types';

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

/** Whether a clear or a draw under `scissor` can write no pixel of the target, so it leaves its mipmaps valid. */
export function scissorIsEmpty(scissor: GpuRect | null | undefined, width: number, height: number): boolean {
  const r = clampScissor(scissor, width, height);
  return r.width === 0 || r.height === 0;
}
