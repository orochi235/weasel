/** Which side of a piece of {@link mergeRegion}'s outline the fill lies on. */
import { cubicEvalAt } from '../curve';
import { flattenCubic } from '../flatten';
import { lerp } from '../scalar';
import type { CubicSegment } from './cubicContours';

/** Curves are flattened to this fraction of the tolerance to tell which side of a piece is filled, and probed this
 *  fraction of it to either side: near-tangent curves a tolerance apart keep their order when flattened. */
export const SIDE_FLATTEN = 64;
const SIDE_PROBE = 1024;
/** How many times a side probe that finds both sides alike is halved before the piece counts as having no edge:
 *  alike may only mean the probe reached past a boundary nearer than it. */
const SIDE_HALVINGS = 20;

/** Each contour's polyline, for counting winding against. */
export function flattenAll(segs: readonly CubicSegment[], tol: number, lines: Map<CubicSegment, number[]>): number[][] {
  const rings: number[][] = [];
  let ring: number[] = [];
  for (const seg of segs) {
    const { c, line } = seg;
    if (ring.length === 0) ring.push(c[0], c[1]);
    else if (ring[ring.length - 2] !== c[0] || ring[ring.length - 1] !== c[1]) {
      rings.push(ring);
      ring = [c[0], c[1]];
    }
    const own = [c[0], c[1]];
    if (line) own.push(c[6], c[7]);
    else flattenCubic(...c, tol, own);
    lines.set(seg, own);
    for (let k = 2; k < own.length; k++) ring.push(own[k]!);
  }
  if (ring.length > 0) rings.push(ring);
  return rings;
}

/** How many times `rings` wind around a point. */
export type Winding = (x: number, y: number) => number;

/**
 * {@link Winding} for `rings`, reading only the edges in the point's band of
 * height: the edges are filed in bands, as many as keeps the filing within a
 * few times the edge count.
 */
export function windingOf(rings: readonly number[][]): Winding {
  const e: number[] = [];
  for (const r of rings) {
    for (let i = 0; i + 3 < r.length; i += 2) if (r[i + 1] !== r[i + 3]) e.push(r[i]!, r[i + 1]!, r[i + 2]!, r[i + 3]!);
  }
  const n = e.length / 4;
  if (n === 0) return () => 0;
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < n; k++) {
    lo = Math.min(lo, e[4 * k + 1]!, e[4 * k + 3]!);
    hi = Math.max(hi, e[4 * k + 1]!, e[4 * k + 3]!);
  }
  let count = n;
  const bandAt = (y: number) => Math.min(count - 1, Math.floor(((y - lo) / (hi - lo)) * count));
  const filed = () => {
    let total = 0;
    for (let k = 0; k < n; k++) total += bandAt(Math.max(e[4 * k + 1]!, e[4 * k + 3]!)) - bandAt(Math.min(e[4 * k + 1]!, e[4 * k + 3]!)) + 1;
    return total;
  };
  while (count > 1 && filed() > 8 * n) count = Math.max(1, count >> 1);
  const bands: number[][] = Array.from({ length: count }, () => []);
  for (let k = 0; k < n; k++) {
    const ay = e[4 * k + 1]!, by = e[4 * k + 3]!;
    for (let b = bandAt(Math.min(ay, by)); b <= bandAt(Math.max(ay, by)); b++) bands[b]!.push(4 * k);
  }
  return (x, y) => {
    if (!(y >= lo && y < hi)) return 0;
    let w = 0;
    for (const k of bands[bandAt(y)]!) {
      const ay = e[k + 1]!,
        by = e[k + 3]!;
      if (ay > y === by > y) continue;
      const ax = e[k]!,
        bx = e[k + 2]!;
      if (x >= lerp(ax, bx, (y - ay) / (by - ay))) continue;
      w += ay <= y ? 1 : -1;
    }
    return w;
  };
}

/** Whether the fill lies left of `seg`'s travel (`true`) or right of it, or
 *  `null` when it lies on both sides or neither however near it is probed.
 *  Judged at its middle. */
export function filledSide(seg: CubicSegment, own: readonly number[], winding: Winding, tol: number): boolean | null {
  const [x, y] = cubicEvalAt(...seg.c, 0.5);
  // Probe beside the stretch of the segment's own polyline nearest the piece's middle, a hair either side: a
  // probe a tolerance out landed past a second curve running nearly tangent to it.
  let best = Infinity, px = x, py = y, dx = 0, dy = 0;
  for (let k = 0; k + 3 < own.length; k += 2) {
    const ax = own[k]!, ay = own[k + 1]!, ex = own[k + 2]! - ax, ey = own[k + 3]! - ay;
    const l2 = ex * ex + ey * ey;
    if (l2 === 0) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2));
    const fx = ax + ex * t, fy = ay + ey * t, d = Math.hypot(fx - x, fy - y);
    if (d < best) { best = d; px = fx; py = fy; dx = ex; dy = ey; }
  }
  const len = Math.hypot(dx, dy);
  if (len < 1e-12) return null;
  for (let k = 0, probe = tol / SIDE_PROBE; k <= SIDE_HALVINGS; k++, probe /= 2) {
    const nx = (dy / len) * probe,
      ny = (-dx / len) * probe;
    const left = winding(px + nx, py + ny) !== 0,
      right = winding(px - nx, py - ny) !== 0;
    if (left !== right) return left;
  }
  return null;
}
