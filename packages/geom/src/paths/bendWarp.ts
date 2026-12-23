/**
 * A shape contour through a bend's warp, as the points a fit draws: samples spaced evenly, one more wherever the
 * contour crosses a spine vertex, and a split at each shape anchor and wherever the contour passes from one leg of a
 * spine break to the other, so no fit runs across a jump. A corner's sides meet as the legs of a sharp corner do; a
 * pen lift's are bridged straight.
 */
import { cubicAxisExtremaTs, cubicEvalAt } from '../curve';
import type { CubicContour, CubicSegment } from './cubicContours';
import { cubicTravelAt, type Point } from './cubicMath';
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

/** Where a contour passes from one leg of a break to the other. */
export interface LegChange {
  brk: PathBreak;
  /** Unit direction of travel into the break, and out of it. */
  dA: Point;
  dB: Point;
}

/** The pieces of one bent contour, in order, and how each meets the next. */
export interface BentPieces {
  pieces: Point[][];
  /** Between `pieces[k]` and the next piece, a closed contour's last meeting its first: the change of leg there, or
   *  null at a shape anchor whose sides lie on one leg. */
  joins: (LegChange | null)[];
  closed: boolean;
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

/** The parameter in `(t0, t1)` where the station of `c`, monotonic there, passes `sigma`, given it does. */
function crossingAt(c: CubicSegment['c'], bend: Bend, sigma: number, t0: number, t1: number, rising: boolean): number {
  let lo = t0, hi = t1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if ((stationOf(bend, cubicEvalAt(...c, mid)[0]) < sigma) === rising) lo = mid; else hi = mid;
  }
  return hi;
}

/** The leg of a break: the one arriving at it, or the one leaving. */
type Leg = 'before' | 'after';

/** Part of a shape segment whose station only rises, only falls, or holds still, and meets breaks at its ends alone. */
interface Stretch {
  seg: CubicSegment;
  t0: number;
  t1: number;
  s0: number;
  s1: number;
  /** The break at either end's station. */
  brk0?: PathBreak;
  brk1?: PathBreak;
}

/** Spine and shape coordinates are float32, so a station this share of the spine's length from a break is on it. */
const ON_BREAK = 2e-7;

/** `seg` cut where its station turns back and where it crosses a spine break. */
function stretchesOf(seg: CubicSegment, { bend, breakAt, period }: Spine): Stretch[] {
  const { c } = seg;
  const { breaks, length } = bend.measure;
  const eps = length * ON_BREAK;
  const endAt = (t: number): { t: number; s: number; brk?: PathBreak } => {
    const s = stationOf(bend, cubicEvalAt(...c, t)[0]);
    const [on] = copiesIn(breakAt, s - eps, s + eps, period);
    return on ? { t, s: on.at, brk: breaks[on.i]! } : { t, s };
  };
  const turns = cubicAxisExtremaTs(c[0], c[2], c[4], c[6]).sort((a, b) => a - b);
  const ends = [endAt(0)];
  for (const t of [...turns, 1]) {
    const from = ends[ends.length - 1]!, to = endAt(t);
    const rising = to.s > from.s;
    const crossed = copiesIn(breakAt, Math.min(from.s, to.s), Math.max(from.s, to.s), period)
      .filter(({ at }) => at !== from.s && at !== to.s)
      .map(({ i, at }) => ({ t: crossingAt(c, bend, at, from.t, t, rising), s: at, brk: breaks[i]! }));
    ends.push(...crossed.sort((a, b) => a.t - b.t), to);
  }
  return ends.slice(1).map((to, i) => {
    const from = ends[i]!;
    return { seg, t0: from.t, t1: to.t, s0: from.s, s1: to.s, brk0: from.brk, brk1: to.brk };
  });
}

/** The parameters `st` is sampled at, its ends included, ascending: those `n` even intervals of its whole segment put
 *  inside it, and each spine vertex it crosses. */
function samplesOf(st: Stretch, { bend, period }: Spine, n: number): number[] {
  const { seg: { c }, t0, t1, s0, s1 } = st;
  const inside: number[] = [];
  for (let i = Math.floor(t0 * n) + 1; i < t1 * n; i++) inside.push(i / n);
  for (const { at } of copiesIn(bend.measure.vertices, Math.min(s0, s1), Math.max(s0, s1), period)) {
    if (at !== s0 && at !== s1) inside.push(crossingAt(c, bend, at, t0, t1, s1 > s0));
  }
  inside.sort((a, b) => a - b);
  const out = [t0];
  for (const t of inside) if (t - out[out.length - 1]! > 1e-12 && t1 - t > 1e-12) out.push(t);
  return [...out, t1];
}

/** `st`'s point at `t`. One at a break's station is placed on the leg `st` lies on, `still` where it holds still. */
function bentAt(st: Stretch, bend: Bend, t: number, still: Leg): Point {
  const { s0, s1 } = st;
  const [x, y] = cubicEvalAt(...st.seg.c, t);
  const s = clamp(stationOf(bend, x), Math.min(s0, s1), Math.max(s0, s1));
  const v = offsetOf(bend, y);
  if (s === s0 && st.brk0) return placed(st.brk0[leavingLeg(st, still)], 0, v);
  if (s === s1 && st.brk1) return placed(st.brk1[arrivingLeg(st, still)], 0, v);
  return stationOff(bend.measure, s, v);
}

/** The leg `st` lies on beside the break it starts from, and beside the one it ends at; `still` where it holds still. */
const leavingLeg = ({ s0, s1 }: Stretch, still: Leg): Leg => (s0 === s1 ? still : s1 > s0 ? 'after' : 'before');
const arrivingLeg = ({ s0, s1 }: Stretch, still: Leg): Leg => (s0 === s1 ? still : s1 > s0 ? 'before' : 'after');

/** The direction bent `st` travels at `t`, on `frame`. */
function travel(st: Stretch, bend: Bend, frame: PathStation, t: number): Point {
  const { c } = st.seg;
  const at = (k: number): Point => ({ x: c[k]! * bend.along, y: c[k + 1]! * bend.side });
  const d = cubicTravelAt(at(0), at(2), at(4), at(6), t) ?? { x: 0, y: 0 };
  const { tangent: tg } = frame;
  return { x: tg.x * d.x - tg.y * d.y, y: tg.y * d.x + tg.x * d.y };
}

/** A bend with what reading its breaks takes. */
interface Spine {
  bend: Bend;
  breakAt: readonly number[];
  period: number | null;
}

/** Even intervals to sample `seg` at, about `step` apart once bent. */
function intervalsOf({ c }: CubicSegment, bend: Bend, step: number): number {
  const reach = (Math.hypot(c[2] - c[0], c[3] - c[1]) + Math.hypot(c[4] - c[2], c[5] - c[3])
    + Math.hypot(c[6] - c[4], c[7] - c[5])) * Math.max(bend.along, 1);
  return Math.min(Math.max(Math.ceil(reach / step), 4), MAX_UNIFORM);
}

/** `contour` bent by `bend`, sampled about `step` apart, as pieces split at each of its anchors and each change of leg. */
export function bentContour({ segs, closed }: CubicContour, bend: Bend, step: number): BentPieces {
  const { measure } = bend;
  const spine: Spine = { bend, breakAt: measure.breaks.map((b) => b.s), period: measure.closed ? measure.length : null };
  const stretches = segs.flatMap((seg) => stretchesOf(seg, spine));
  const moves = (st: Stretch) => st.s0 !== st.s1;
  // The leg the walk stands on. A closed contour comes to its start along its last stretch; an open one waits there
  // on the leg it leaves by.
  const last = closed ? stretches.filter(moves).at(-1) : undefined;
  const first = stretches.find(moves);
  let leg: Leg = last ? arrivingLeg(last, 'after') : first ? leavingLeg(first, 'after') : 'after';
  const pieces: Point[][] = [];
  const joins: BentPieces['joins'] = [];
  let seam: LegChange | null = null;
  let n = 0;
  stretches.forEach((st, i) => {
    const prev = stretches[i - 1] ?? stretches[stretches.length - 1]!;
    const leaving = leavingLeg(st, leg);
    const brk = st.brk0;
    const change = brk && leaving !== leg
      ? { brk, dA: travel(prev, bend, brk[leg], prev.t1), dB: travel(st, bend, brk[leaving], st.t0) }
      : null;
    const opens = i === 0 || st.seg !== prev.seg;
    if (opens) n = intervalsOf(st.seg, bend, step);
    if (i === 0) seam = change;
    else if (opens || change) joins.push(change);
    if (opens || change) pieces.push([]);
    const points = samplesOf(st, spine, n).map((t) => bentAt(st, bend, t, leaving));
    pieces[pieces.length - 1]!.push(...(opens || change ? points : points.slice(1)));
    leg = arrivingLeg(st, leaving);
  });
  joins.push(seam);
  return { pieces, joins, closed };
}

const dot = (p: Point, q: Point) => p.x * q.x + p.y * q.y;
const cross = (p: Point, q: Point) => p.x * q.y - p.y * q.x;
const minus = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });

/** Going `back` from the end of piece `k`, or else on from its start, the first point that lies on the kept side of `m` along `d`. A piece wholly
 *  past `m` on the line through it is passed over for the one beyond its anchor. Null when there is none. */
function keptEnd({ pieces, joins, closed }: BentPieces, k: number, m: Point, d: Point, back: boolean): { k: number; i: number } | null {
  const n = pieces.length;
  // A sample rounding alone parts from `m` goes too, or a fit would read its heading from it.
  const near = 1e-9 * (1 + Math.abs(m.x) + Math.abs(m.y));
  for (let hops = 0; hops < n; hops++) {
    const at = back ? k - hops : k + hops;
    if (!closed && (at < 0 || at >= n)) return null;
    const piece = pieces[(at + n) % n]!;
    const past = (p: Point) => (back ? dot(minus(p, m), d) > -near : dot(minus(p, m), d) < near);
    const kept = piece.map((p) => !past(p));
    const i = back ? kept.lastIndexOf(true) : kept.indexOf(true);
    if (i >= 0) return { k: at, i };
    const straight = piece.every((p) => Math.abs(cross(minus(p, m), d)) <= near + 1e-6 * Math.abs(dot(minus(p, m), d)));
    if (!straight || joins[((back ? at - 1 : at) + n) % n]) return null;
  }
  return null;
}

/** `pieces` cut back to `m`, where the leg into the join after piece `k` crosses the leg out of it. */
function cutBack(bent: BentPieces, k: number, m: Point, { dA, dB }: LegChange): void {
  const { pieces } = bent;
  const n = pieces.length;
  const a = keptEnd(bent, k, m, dA, true), b = keptEnd(bent, k + 1, m, dB, false);
  if (!a || !b || b.k - a.k > n || (b.k - a.k === n && b.i > a.i)) return;
  for (let j = a.k + 1; j < b.k; j++) pieces[(j + n) % n] = [m];
  pieces[(a.k + n) % n]!.splice(a.i + 1, Infinity, m);
  pieces[b.k % n]!.splice(0, b.i, m);
}

/**
 * Per change of leg in `joins`, the points drawn straight between its piece and the next, `pieces` cut back in place
 * where they cross; null at a plain anchor. At a corner, legs that part carry on along themselves to where they meet,
 * a miter; legs that cross are cut back to the crossing. A pen lift, or legs that do neither, are bridged straight.
 */
export function joinPieces(bent: BentPieces): (Point[] | null)[] {
  const { pieces, joins } = bent;
  return joins.map((join, k) => {
    if (!join) return null;
    const { brk, dA, dB } = join;
    const pa = pieces[k]!.at(-1)!, pb = pieces[(k + 1) % pieces.length]![0]!;
    const det = cross(dA, dB);
    if (brk.lift || Math.abs(det) < 1e-12) return [];
    const gap = minus(pb, pa);
    const a = cross(gap, dB) / det, b = cross(dA, gap) / det;
    const m = { x: pa.x + dA.x * a, y: pa.y + dA.y * a };
    if (a >= 0 && b >= 0) return [m];
    if (a <= 0 && b <= 0) cutBack(bent, k, m, join);
    return [];
  });
}
