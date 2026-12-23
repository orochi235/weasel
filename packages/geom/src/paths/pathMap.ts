import type { Affine } from '../affine';
import { rectToRect } from '../affine';
import { fitAffine } from '../affineFit';
import type { Path, PolygonPath } from '../path';
import { resolveCorners } from './corners';
import { hasCorners } from './cornerSpec';
import { drawsBeforeMove } from './transformPath';

/** How far, as a fraction of the paths' extent, a point may stray from the map and still count as
 *  carried by it: short of anything a drawing shows. */
const MAP_TOLERANCE = 1e-6;

/**
 * The affine map taking `from` onto `to`, two paths drawn by the same commands, or `null` when no one
 * map does. The outlines the paths draw are compared, rounded corners and the implicit start of a path
 * that draws before its first moveto included. A move answers with an exact identity linear part,
 * `[1, 0, 0, 1, dx, dy]`, so a caller holding something derived from `from` can tell a move, which
 * carries it exactly, from a reshape. Points count as mapped within a millionth of the paths' extent,
 * plus what float32 storage rounds of their stored coordinates.
 */
export function pathMapFor(from: Path, to: Path): Affine | null {
  if (from.kind === 'rect' || to.kind === 'rect') {
    if (from.kind !== 'rect' || to.kind !== 'rect') return null;
    if (from.width === to.width && from.height === to.height) return [1, 0, 0, 1, to.x - from.x, to.y - from.y];
    const map = rectToRect(from.x, from.y, from.width, from.height, to.x, to.y, to.width, to.height);
    return canMapExtent(from.width, to.width, map[0]) && canMapExtent(from.height, to.height, map[3]) ? map : null;
  }
  // A move carries corner specs exactly, so the same specs over moved anchors skip resolving them.
  if (from.corners === to.corners) {
    const raw = outlineFit(from, to);
    if (raw && isPathMove(raw.move) && fits(raw.p, raw.q, raw.move, raw.near)) return raw.move;
    if (!hasCorners(from)) return raw && fitMap(raw);
  }
  const fit = outlineFit(resolveCorners(from), resolveCorners(to));
  return fit && (fits(fit.p, fit.q, fit.move, fit.near) ? fit.move : fitMap(fit));
}

/** Two outlines' world points and how near counts as mapped, with the move their first points make. */
interface OutlineFit { p: Float64Array; q: Float64Array; near: number; move: Affine }

function outlineFit(from: PolygonPath, to: PolygonPath): OutlineFit | null {
  if (from.coords.length !== to.coords.length || from.commands.length !== to.commands.length) return null;
  for (let i = 0; i < from.commands.length; i++) if (from.commands[i] !== to.commands[i]) return null;
  const p = worldPoints(from), q = worldPoints(to);
  if (p.length < 2) return null;
  const near = MAP_TOLERANCE * Math.max(extentOf(p), extentOf(q)) + 2 * Math.max(roundingOf(from), roundingOf(to));
  return { p, q, near, move: [1, 0, 0, 1, q[0]! - p[0]!, q[1]! - p[1]!] };
}

function fitMap({ p, q, near }: OutlineFit): Affine | null {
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

/** The points `path` draws through, in world space: its coords plus its origin, and the start it draws from
 *  before any moveto. */
function worldPoints(path: PolygonPath): Float64Array {
  const implicit = drawsBeforeMove(path.commands) ? 2 : 0;
  const out = new Float64Array(path.coords.length + implicit);
  const ox = path.origin?.x ?? 0, oy = path.origin?.y ?? 0;
  for (let i = 0; i < path.coords.length; i += 2) {
    out[i] = path.coords[i]! + ox;
    out[i + 1] = path.coords[i + 1]! + oy;
  }
  if (implicit) { out[path.coords.length] = ox; out[path.coords.length + 1] = oy; }
  return out;
}

/** The larger side of the box around `p`'s points. */
function extentOf(p: Float64Array): number {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    minX = Math.min(minX, p[i]!); maxX = Math.max(maxX, p[i]!);
    minY = Math.min(minY, p[i + 1]!); maxY = Math.max(maxY, p[i + 1]!);
  }
  return Math.max(maxX - minX, maxY - minY);
}

/** The spacing of float32 values at `path`'s largest stored coordinate: the most its storage rounds one. */
function roundingOf(path: PolygonPath): number {
  let max = 0;
  for (let i = 0; i < path.coords.length; i++) max = Math.max(max, Math.abs(path.coords[i]!));
  return max === 0 ? 0 : 2 ** (Math.floor(Math.log2(max)) - 23);
}
