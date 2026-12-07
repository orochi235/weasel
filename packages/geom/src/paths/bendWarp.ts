/**
 * One shape segment through a bend's warp, as the points a fit draws: samples spaced evenly, one more wherever the
 * segment crosses a spine vertex, and a split wherever it crosses a spine break, each side kept apart so no fit runs
 * across a jump. A corner's sides meet as the legs of a sharp corner do; a pen lift's are bridged straight.
 */
import { cubicEvalAt } from '../curve';
import type { CubicSegment } from './cubicContours';
import type { Point } from './cubicMath';
import type { PathBreak, PathMeasure, PathStation } from './pathMeasure';
import { clamp } from '../scalar';
import { wrapPositive } from '../angle';

/** How a shape's coordinates map onto its spine: `x` to `(x - x0) * along` along it, `y` to `(y - y0) * side` off it. */
export interface Bend {
  measure: PathMeasure;
  x0: number;
  y0: number;
  along: number;
  side: number;
}

/** The pieces of one bent segment, in order, and how each meets the next. */
export interface BentPieces {
  pieces: Point[][];
  /** Between `pieces[k]` and `pieces[k + 1]`: the break, and the direction each side travels there. */
  joins: { brk: PathBreak; dA: Point; dB: Point }[];
}

const MAX_UNIFORM = 512;

/** `frame`'s point carried `run` on along its heading and `v` off it along its normal. */
function placed(frame: PathStation, run: number, v: number): Point {
  const { point, tangent } = frame;
  return { x: point.x + tangent.x * run - tangent.y * v, y: point.y + tangent.y * run + tangent.x * v };
}

/** The point `s` along the spine and `v` off it along its normal. Past either end of an open spine it carries on
 *  straight; round a closed one it wraps. */
function stationOff(measure: PathMeasure, s: number, v: number): Point {
  const L = measure.length;
  const at = measure.closed ? wrapPositive(s, L) : s;
  const clamped = clamp(at, 0, L);
  return placed(measure.at(clamped, true), at - clamped, v);
}

const stationOf = (bend: Bend, x: number) => (x - bend.x0) * bend.along;
const offsetOf = (bend: Bend, y: number) => (y - bend.y0) * bend.side;

/** Shape point `(x, y)` bent. */
export function bentPoint(bend: Bend, x: number, y: number): Point {
  return stationOff(bend.measure, stationOf(bend, x), offsetOf(bend, y));
}

/** Index of the first of `values`, ascending, not below `v`. */
function lowerBound(values: readonly number[], v: number): number {
  let lo = 0, hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (values[mid]! < v) lo = mid + 1; else hi = mid;
  }
  return lo;
}

/** Each `values[i] + k * period` in `(lo, hi]`, with its `i`; only `k = 0` when `period` is null. */
function copiesIn(values: readonly number[], lo: number, hi: number, period: number | null): { i: number; at: number }[] {
  const out: { i: number; at: number }[] = [];
  const kLo = period ? Math.floor(lo / period) - 1 : 0;
  const kHi = period ? Math.floor(hi / period) + 1 : 0;
  for (let k = kLo; k <= kHi; k++) {
    const shift = k * (period ?? 0);
    for (let i = lowerBound(values, lo - shift); i < values.length && values[i]! + shift <= hi; i++) {
      if (values[i]! + shift > lo) out.push({ i, at: values[i]! + shift });
    }
  }
  return out;
}

/** The parameter in `(t0, t1]` where the station of `c` passes `sigma`, given it does. */
function crossingAt(c: CubicSegment['c'], bend: Bend, sigma: number, t0: number, t1: number): number {
  const below = (t: number) => stationOf(bend, cubicEvalAt(...c, t)[0]) < sigma;
  const side = below(t0);
  let lo = t0, hi = t1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (below(mid) === side) lo = mid; else hi = mid;
  }
  return hi;
}

/** The direction the bent segment travels at `t`, on `frame`. */
function travel(c: CubicSegment['c'], bend: Bend, frame: PathStation, t: number): Point {
  const u = 1 - t;
  const d = (k: number) => 3 * (u * u * (c[k + 2]! - c[k]!) + 2 * u * t * (c[k + 4]! - c[k + 2]!) + t * t * (c[k + 6]! - c[k + 4]!));
  const ds = d(0) * bend.along, dv = d(1) * bend.side;
  const { tangent: tg } = frame;
  return { x: tg.x * ds - tg.y * dv, y: tg.y * ds + tg.x * dv };
}

interface Cut { t: number; brk?: PathBreak }

/** The parameters `seg` is sampled at: evenly spaced, `step` apart once bent, plus each spine vertex and break it
 *  crosses inside it, ascending. */
function cutsOf(seg: CubicSegment, bend: Bend, step: number): Cut[] {
  const { c } = seg;
  const { measure } = bend;
  const reach = (Math.hypot(c[2] - c[0], c[3] - c[1]) + Math.hypot(c[4] - c[2], c[5] - c[3])
    + Math.hypot(c[6] - c[4], c[7] - c[5])) * Math.max(bend.along, 1);
  const n = Math.min(Math.max(Math.ceil(reach / step), 4), MAX_UNIFORM);
  const period = measure.closed ? measure.length : null;
  const breakAt = measure.breaks.map((b) => b.s);
  const cuts: Cut[] = [{ t: 0 }];
  let s0 = stationOf(bend, c[0]);
  for (let i = 1; i <= n; i++) {
    const t0 = (i - 1) / n, t1 = i / n;
    const s1 = stationOf(bend, cubicEvalAt(...c, t1)[0]);
    const lo = Math.min(s0, s1), hi = Math.max(s0, s1);
    const extra: Cut[] = [];
    for (const { at } of copiesIn(measure.vertices, lo, hi, period)) extra.push({ t: crossingAt(c, bend, at, t0, t1) });
    for (const { i: k, at } of copiesIn(breakAt, lo, hi, period)) {
      const t = crossingAt(c, bend, at, t0, t1);
      if (t > 1e-9 && t < 1 - 1e-9) extra.push({ t, brk: measure.breaks[k]! });
    }
    extra.sort((a, b) => a.t - b.t);
    cuts.push(...extra, { t: t1 });
    s0 = s1;
  }
  // A cut on an even sample replaces it; a break wins over a plain sample.
  const out: Cut[] = [];
  for (const cut of cuts) {
    const last = out[out.length - 1];
    if (last && Math.abs(cut.t - last.t) < 1e-12) { if (cut.brk && !last.brk) out[out.length - 1] = cut; } else out.push(cut);
  }
  return out;
}

/** `seg` bent by `bend`, as pieces split at each spine break it crosses. */
export function bentPieces(seg: CubicSegment, bend: Bend, step: number): BentPieces {
  const { c } = seg;
  const pieces: Point[][] = [[]];
  const joins: BentPieces['joins'] = [];
  for (const { t, brk } of cutsOf(seg, bend, step)) {
    const [x, y] = cubicEvalAt(...c, t);
    const v = offsetOf(bend, y);
    if (!brk) {
      pieces[pieces.length - 1]!.push(bentPoint(bend, x, y));
      continue;
    }
    // Travel toward larger stations arrives on the break's `before` side.
    const forward = travel(c, bend, brk.after, t);
    const rising = forward.x * brk.after.tangent.x + forward.y * brk.after.tangent.y >= 0;
    const [from, to] = rising ? [brk.before, brk.after] : [brk.after, brk.before];
    pieces[pieces.length - 1]!.push(placed(from, 0, v));
    pieces.push([placed(to, 0, v)]);
    joins.push({ brk, dA: travel(c, bend, from, t), dB: travel(c, bend, to, t) });
  }
  return { pieces, joins };
}

const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y;
const cross = (p: Point, q: Point) => p.x * q.y - p.y * q.x;

/**
 * The points drawn straight between each piece and the next, `pieces` cut back in place where they cross. At a
 * corner, legs that part carry on along themselves to where they meet, a miter; legs that cross are cut back to the
 * crossing. A pen lift, or legs that do neither, are bridged straight.
 */
export function joinPieces({ pieces, joins }: BentPieces): Point[][] {
  return joins.map(({ brk, dA, dB }, k) => {
    const A = pieces[k]!, B = pieces[k + 1]!;
    const pa = A[A.length - 1]!, pb = B[0]!;
    const det = cross(dA, dB);
    if (brk.lift || Math.abs(det) < 1e-12 * Math.hypot(dA.x, dA.y) * Math.hypot(dB.x, dB.y)) return [];
    const gap = { x: pb.x - pa.x, y: pb.y - pa.y };
    const a = cross(gap, dB) / det, b = cross(dA, gap) / det;
    const m = { x: pa.x + dA.x * a, y: pa.y + dA.y * a };
    if (a >= 0 && b >= 0) return [m];
    if (a > 0 || b > 0) return [];
    let ia = A.length - 1;
    while (ia >= 0 && dot({ x: A[ia]!.x - m.x, y: A[ia]!.y - m.y }, dA) > 0) ia--;
    const ib = B.findIndex((p) => dot({ x: p.x - m.x, y: p.y - m.y }, dB) >= 0);
    if (ia < 0 || ib < 0) return [];
    A.splice(ia + 1, A.length, m);
    B.splice(0, ib, m);
    return [];
  });
}
