import { truncateRect } from './scissor';
import type { GpuTarget } from './types';

export function checkResolveTarget(source: GpuTarget, dest: GpuTarget): void {
  if (dest.samples > 1) throw new Error('weasel: a resolve destination must be single-sampled');
  if (source === dest) throw new Error('weasel: a resolve requires distinct source and destination targets');
}

/** What a resolve copies, bottom-up: `width × height` from `source` at `sx, sy` into `dest` at `dx, dy`. */
export interface ResolveExtent {
  readonly sx: number;
  readonly sy: number;
  readonly dx: number;
  readonly dy: number;
  readonly width: number;
  readonly height: number;
}

/** The copy of `source`'s bottom-left `width × height` into `dest` at `x, y`, clipped to both targets as GL's blit
 *  clips it, or `null` where it copies no pixel, which both backends treat as no operation at all. */
export function clipResolve(
  source: { readonly width: number; readonly height: number }, dest: { readonly width: number; readonly height: number },
  copyWidth: number, copyHeight: number, destX: number, destY: number,
): ResolveExtent | null {
  const { x, y, width, height } = truncateRect({ x: destX, y: destY, width: copyWidth, height: copyHeight });
  const sx = Math.max(0, -x);
  const sy = Math.max(0, -y);
  const w = Math.min(width, source.width, dest.width - x) - sx;
  const h = Math.min(height, source.height, dest.height - y) - sy;
  if (!(w > 0 && h > 0)) return null;
  return { sx, sy, dx: x + sx, dy: y + sy, width: w, height: h };
}
