import type { Affine } from '../affine';
import { rectToRect } from '../affine';
import { fitAffine } from '../affineFit';
import type { Path, PolygonPath } from '../path';

/** How far, as a fraction of the paths' size, a point may stray from the map and still count as
 *  carried by it: past float32's rounding of path coordinates, short of anything a drawing shows. */
const MAP_TOLERANCE = 1e-6;

/**
 * The affine map taking `from` onto `to`, two paths drawn by the same commands, or `null` when no one
 * map does. A move answers with an exact identity linear part, `[1, 0, 0, 1, dx, dy]`, so a caller
 * holding something derived from `from` can tell a move, which carries it exactly, from a reshape.
 * Points count as mapped within a millionth of the paths' size, which covers float32 rounding.
 */
export function pathMapFor(from: Path, to: Path): Affine | null {
  if (from.kind === 'rect' || to.kind === 'rect') {
    if (from.kind !== 'rect' || to.kind !== 'rect') return null;
    if (from.width === to.width && from.height === to.height) return [1, 0, 0, 1, to.x - from.x, to.y - from.y];
    const map = rectToRect(from.x, from.y, from.width, from.height, to.x, to.y, to.width, to.height);
    return canMapExtent(from.width, to.width, map[0]) && canMapExtent(from.height, to.height, map[3]) ? map : null;
  }
  if (from.coords.length !== to.coords.length || from.commands.length !== to.commands.length) return null;
  if (from.corners !== to.corners && (from.corners !== undefined || to.corners !== undefined)) return null;
  for (let i = 0; i < from.commands.length; i++) if (from.commands[i] !== to.commands[i]) return null;
  const p = worldCoords(from), q = worldCoords(to);
  if (p.length < 2) return null;
  let size = 1;
  for (let i = 0; i < p.length; i++) size = Math.max(size, Math.abs(p[i]!), Math.abs(q[i]!));
  const near = MAP_TOLERANCE * size;
  const move: Affine = [1, 0, 0, 1, q[0]! - p[0]!, q[1]! - p[1]!];
  if (fits(p, q, move, near)) return move;
  const m = fitAffine(p, q);
  return m && fits(p, q, m, near) ? m : null;
}

function canMapExtent(from: number, to: number, scale: number): boolean {
  if (from === to) return true;
  return scale !== 1 && (scale !== 0 || to === 0);
}

/** Whether `m` is a move: no turn, stretch or slant. */
export const isPathMove = (m: Affine): boolean => m[0] === 1 && m[1] === 0 && m[2] === 0 && m[3] === 1;

function fits(p: Float64Array, q: Float64Array, m: Affine, near: number): boolean {
  const [a, b, c, d, e, f] = m;
  for (let i = 0; i < p.length; i += 2) {
    const x = p[i]!, y = p[i + 1]!;
    if (Math.abs(a * x + c * y + e - q[i]!) > near || Math.abs(b * x + d * y + f - q[i + 1]!) > near) return false;
  }
  return true;
}

function worldCoords(path: PolygonPath): Float64Array {
  const out = Float64Array.from(path.coords);
  const ox = path.origin?.x ?? 0, oy = path.origin?.y ?? 0;
  if (ox !== 0 || oy !== 0) for (let i = 0; i < out.length; i += 2) { out[i]! += ox; out[i + 1]! += oy; }
  return out;
}
