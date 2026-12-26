import type { GpuRect } from './types';

/** Whether a draw under `viewport` can write no pixel of a `width` × `height` target: the viewport has no area, or
 *  lies wholly off the target. Both backends then skip the draw, and leave the target's mipmaps valid. */
export function viewportIsEmpty(viewport: GpuRect, width: number, height: number): boolean {
  const x0 = Math.max(0, viewport.x);
  const y0 = Math.max(0, viewport.y);
  const x1 = Math.min(width, viewport.x + viewport.width);
  const y1 = Math.min(height, viewport.y + viewport.height);
  // A size a stub cannot report (NaN) is not evidence of no area.
  return x1 <= x0 || y1 <= y0;
}
