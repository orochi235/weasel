/** Cubics that draw a straight run: a line, or one whose controls all lie on one line, which may stop, run past its
 *  chord, or turn back along the way. */
import { roundingOf } from '../booleans/rounding';
import { cubicAxisExtremaTs, cubicEvalAt } from '../curve';
import { clamp01, lerp } from '../scalar';
import type { Point } from './cubicMath';
import type { CubicSegment } from './cubicContours';

type Pt = [number, number];
type C = CubicSegment['c'];

/** The straight run a segment covers, from `a` to `b`, and every parameter at which the segment passes the point a
 *  fraction of the way along it. A point where it turns back is touched, not passed. */
export interface StraightRun {
  a: Pt;
  b: Pt;
  stops: readonly { t: number; p: Pt }[];
  at(fraction: number): number[];
}

/** The run `seg` draws, or null when its controls stray from one line by more than their coordinates' rounding. */
export function straightRun(seg: CubicSegment, frame?: Point): StraightRun | null {
  const c = seg.c;
  if (seg.line) return { a: [c[0], c[1]], b: [c[6], c[7]], stops: [], at: (fraction) => [fraction] };
  let axis: Pt = [0, 0], length = 0;
  for (const k of [6, 4, 2]) {
    const x = c[k] - c[0], y = c[k + 1] - c[1], l = Math.hypot(x, y);
    if (l > length) { axis = [x / l, y / l]; length = l; }
  }
  const control = (i: number) => ({ x: c[i], y: c[i + 1] });
  const { stored: rounding } = roundingOf([control(0), control(2), control(4), control(6)], frame);
  const tolerance = Math.abs(axis[1]) * rounding.x + Math.abs(axis[0]) * rounding.y;
  const off = (k: number) => Math.abs((c[k] - c[0]) * axis[1] - (c[k + 1] - c[1]) * axis[0]);
  if (length === 0 || off(2) > tolerance || off(4) > tolerance || off(6) > tolerance) return null;

  const [v1, v2, v3] = [2, 4, 6].map((k) => (c[k] - c[0]) * axis[0] + (c[k + 1] - c[1]) * axis[1]);
  const along = (t: number) => (t === 1 ? v3 : cubicEvalAt(0, 0, v1, 0, v2, 0, v3, 0, t)[0]);
  const ts = [0, ...turns(along, cubicAxisExtremaTs(0, v1, v2, v3), Math.abs(axis[0]) * rounding.x + Math.abs(axis[1]) * rounding.y), 1];
  const vs = ts.map(along);
  const low = vs.indexOf(Math.min(...vs)), high = vs.indexOf(Math.max(...vs));
  const pointAt = (t: number): Pt => (t === 0 ? [c[0], c[1]] : t === 1 ? [c[6], c[7]] : cubicEvalAt(...c, t));
  return {
    a: pointAt(ts[low]),
    b: pointAt(ts[high]),
    stops: ts.map((t) => ({ t, p: pointAt(t) })),
    at: (fraction) => {
      const v = fraction === 1 ? vs[high] : lerp(vs[low], vs[high], fraction);
      const out: number[] = [];
      if (v === vs[0]) out.push(0);
      for (let k = 1; k < ts.length; k++) {
        if ((v - vs[k - 1]) * (v - vs[k]) < 0) out.push(bisect((t) => along(t) < v, ts[k - 1], ts[k]));
      }
      if (v === vs[vs.length - 1]) out.push(1);
      return out;
    },
  };
}

/** Those of `stops`, where `along` stands still, at which it turns back by more than `tolerance`. */
function turns(along: (t: number) => number, stops: readonly number[], tolerance: number): number[] {
  const ts = [...stops].sort((p, q) => p - q);
  if (ts.length === 2 && Math.abs(along(ts[0]) - along(ts[1])) <= tolerance) return [];
  return ts.filter((t, i) => {
    const before = along(t) - along(i > 0 ? ts[i - 1] : 0), after = along(i + 1 < ts.length ? ts[i + 1] : 1) - along(t);
    return Math.abs(before) > tolerance && Math.abs(after) > tolerance && before * after < 0;
  });
}

/** Where `below` changes between `lo` and `hi`. */
function bisect(below: (t: number) => boolean, lo: number, hi: number): number {
  const first = below(lo);
  for (let step = 0; step < 52; step++) {
    const mid = (lo + hi) / 2;
    if (below(mid) === first) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Each place cubic `c` passes from one side of the run from `a` to `b` to the other, or meets it transversely at an endpoint, as the fraction
 *  of the way along the run and the parameter on `c`: the roots of its signed distance on each monotone interval. */
export function lineCurveCrossings({ a, b }: StraightRun, c: C): Pt[] {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  if (!(length > 0)) return [];
  const ux = dx / length, uy = dy / length;
  const off = (x: number, y: number) => ux * (y - a[1]) - uy * (x - a[0]);
  const ds: [number, number, number, number] = [off(c[0], c[1]), off(c[2], c[3]), off(c[4], c[5]), off(c[6], c[7])];
  const bounds = [...new Set([0, ...cubicAxisExtremaTs(...ds), 1])].sort((p, q) => p - q);
  const distance = (t: number) => cubicEvalAt(ds[0], 0, ds[1], 0, ds[2], 0, ds[3], 0, t)[0];
  const rounding = 16 * Number.EPSILON * Math.max(...a.map(Math.abs), ...b.map(Math.abs), ...c.map(Math.abs));
  const signs = bounds.map((t) => {
    const d = distance(t);
    return Math.abs(d) <= rounding ? 0 : Math.sign(d);
  });
  const roots: number[] = [];
  for (let i = 0; i < bounds.length; i++) {
    if (signs[i] !== 0) continue;
    const passes = i === 0 ? Math.abs(ds[1] - ds[0]) > rounding
      : i === bounds.length - 1 ? Math.abs(ds[3] - ds[2]) > rounding : signs[i - 1] !== 0 && signs[i - 1] === -signs[i + 1];
    if (passes) roots.push(bounds[i]);
  }
  for (let i = 1; i < bounds.length; i++) {
    if (signs[i - 1] * signs[i] < 0) roots.push(bisect((t) => Math.sign(distance(t)) === signs[i - 1], bounds[i - 1], bounds[i]));
  }
  const found: Pt[] = [];
  for (const t of roots) {
    const [x, y] = cubicEvalAt(...c, t);
    const s = ((x - a[0]) * ux + (y - a[1]) * uy) / length;
    const slack = rounding / length;
    if (s < -slack || s > 1 + slack) continue;
    const fraction = Math.abs(s) <= slack ? 0 : Math.abs(s - 1) <= slack ? 1 : clamp01(s);
    found.push([fraction, t]);
  }
  return found;
}
