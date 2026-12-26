import { pathLengthTable } from '../along/pathTable';
import { segmentArc, tableInternals } from '../along/lengthTable';
import { segmentParam } from '../along/positions';
import type { Path } from '../path';
import type { Point } from '../paths/cubicMath';
import { curvatureFromDerivatives } from '../paths/curvature';
import { lerp } from '../scalar';
import type { TrackShape } from './shape';

/**
 * Where a track shape keeps how sharply it bends: a function of the fraction `f` (any `f`, as an open `at` reads it)
 * giving the curvature against the shape's own normal, positive where it bends toward the normal and negative where
 * it bends away. A shape without one is judged by its sampled stations alone.
 */
export const BEND: unique symbol = Symbol('track.bend');

/** How sharply a shape bends at fraction `f`, against its normal. */
export type BendAt = (f: number) => number;

type Bending = TrackShape & { readonly [BEND]?: BendAt };

/** `shape`'s curvature function, or undefined for a shape that offers none. */
export const bendOf = (shape: TrackShape): BendAt | undefined => (shape as Bending)[BEND];

/** Gives `shape` its curvature function, hidden from enumeration as a shape's spec is. */
export function withBend<T extends TrackShape>(shape: T, bend: BendAt | undefined): T {
  if (bend) Object.defineProperty(shape, BEND, { value: bend, enumerable: false });
  return shape;
}

/** The derivatives of the Bezier given as flat 2D control points at parameter `t`: first and second. */
function derivatives(c: ArrayLike<number>, t: number): [Point, Point] {
  const n = c.length / 2 - 1;
  const p = (i: number): Point => ({ x: c[2 * i]!, y: c[2 * i + 1]! });
  if (n === 2) {
    const [p0, p1, p2] = [p(0), p(1), p(2)];
    return [
      { x: 2 * ((1 - t) * (p1.x - p0.x) + t * (p2.x - p1.x)), y: 2 * ((1 - t) * (p1.y - p0.y) + t * (p2.y - p1.y)) },
      { x: 2 * (p2.x - 2 * p1.x + p0.x), y: 2 * (p2.y - 2 * p1.y + p0.y) },
    ];
  }
  const [p0, p1, p2, p3] = [p(0), p(1), p(2), p(3)];
  const u = 1 - t;
  return [
    {
      x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
      y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
    },
    {
      x: 6 * u * (p2.x - 2 * p1.x + p0.x) + 6 * t * (p3.x - 2 * p2.x + p1.x),
      y: 6 * u * (p2.y - 2 * p1.y + p0.y) + 6 * t * (p3.y - 2 * p2.y + p1.y),
    },
  ];
}

/** The length of a control polygon given as flat 2D points. */
function reach(c: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 2; i + 1 < c.length; i += 2) sum += Math.hypot(c[i]! - c[i - 2]!, c[i + 1]! - c[i - 1]!);
  return sum;
}

/**
 * The curvature of `path` at pen-order length `s`, against a track's normal (left of travel on a y-down screen, as
 * `pathShape`'s is), read off the curve's own control points. 0 on a straight segment, and past either end.
 */
export function pathBendAt(path: Path, s: number): number {
  const table = pathLengthTable(path);
  if (!(s >= 0 && s <= table.total)) return 0;
  const { runStart } = table;
  let r = 0;
  while (r < table.runs.length - 1 && runStart[r + 1]! <= s) r++;
  const cum = tableInternals(table).cum[r]!;
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid]! <= s) lo = mid;
    else hi = mid;
  }
  const arc = segmentArc(table, r, lo);
  if (!arc) return 0;
  const [d1, d2] = derivatives(arc.coords, segmentParam(table, r, lo, s, arc));
  // `curvatureFromDerivatives` is positive toward the left normal (-dy, dx); a track's normal is the other way.
  return -curvatureFromDerivatives(d1, d2, reach(arc.coords));
}

const GOLDEN = (Math.sqrt(5) - 1) / 2;

/**
 * The largest of `bend` scaled by `scale` over the ascending `fractions`, refined by a golden-section search between
 * the neighbors of the largest sample so a peak between samples is found: the samples and the extreme.
 */
export function peakBend(bend: BendAt, fractions: readonly number[], scale: number): number {
  let at = 0;
  let best = -Infinity;
  for (let i = 0; i < fractions.length; i++) {
    const v = scale * bend(fractions[i]!);
    if (v > best) [at, best] = [i, v];
  }
  for (const [a0, b0] of [[fractions[at - 1], fractions[at]], [fractions[at], fractions[at + 1]]] as const) {
    if (a0 === undefined || b0 === undefined) continue;
    let a = a0;
    let b = b0;
    for (let i = 0; i < 60 && b - a > 0; i++) {
      const c = lerp(b, a, GOLDEN);
      const e = lerp(a, b, GOLDEN);
      if (scale * bend(c) > scale * bend(e)) b = e;
      else a = c;
    }
    best = Math.max(best, scale * bend((a + b) / 2));
  }
  return best;
}

/** True once `shift` along a shape's normal reaches a center of curvature, a bend of `peak` (shift times curvature at
 *  its largest), equality counting to within a relative rounding hair. */
export const reachesCenter = (peak: number): boolean => peak >= 1 - 1e-9;
