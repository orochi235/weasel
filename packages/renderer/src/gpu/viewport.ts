import { clampScissor, truncateRect } from './scissor';
import type { GpuRect } from './types';

/** The viewport a backend applies for `rect`, as a fresh copy truncated as `normalizeScissor` truncates a scissor,
 *  which GL's integer `viewport` does too. Each backend reads this where it accepts a viewport, so what a draw is
 *  judged by is what the GPU uses. */
export function normalizeViewport(rect: GpuRect): GpuRect {
  return truncateRect(rect);
}

/** Whether a draw under `viewport` and `scissor`, both as applied, can write no pixel of a `width` × `height` target:
 *  the three share no area. Both backends then skip the draw, and leave the target's mipmaps valid. */
export function drawIsEmpty(viewport: GpuRect, scissor: GpuRect | null, width: number, height: number): boolean {
  const s = clampScissor(scissor, width, height);
  const x0 = Math.max(s.x, viewport.x);
  const y0 = Math.max(s.y, viewport.y);
  const x1 = Math.min(s.x + s.width, viewport.x + viewport.width);
  const y1 = Math.min(s.y + s.height, viewport.y + viewport.height);
  // A size a stub cannot report (NaN) is not evidence of no area.
  return x1 <= x0 || y1 <= y0;
}
