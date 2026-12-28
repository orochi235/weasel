/** Settling a guess at where two curves meet onto the curves themselves. */

import type { Point } from '../paths/cubicMath';
import { derivSeg, evalSeg, type Seg } from '../booleans/contourSegments';
import type { SegmentCrossing } from './segmentIntersections';

/** Halving steps enough to reach a contact where Newton's method only converges linearly. */
const STEPS = 40;
/** The sine of the angle between two tangents below which a contact is taken for a touch. */
const GRAZING = 1e-3;
/** How far, in either parameter, a touch may lie from the point it was found from. */
const NEAR_T = 1e-2;

/** Two curves, with what settling a contact on them reads. */
export interface CurvePair {
  readonly origin: Point;
  readonly a: Seg;
  readonly b: Seg;
  /** The first derivative of each as a curve of its own. */
  readonly da: Seg;
  readonly db: Seg;
  /** How far apart rounding alone can put one point evaluated on each. */
  readonly reach: number;
}

/** A parameter on each curve. */
export type Params = readonly [ta: number, tb: number];

const clampT = (t: number): number => Math.min(1, Math.max(0, t));
const cross = (p: Point, q: Point): number => p.x * q.y - p.y * q.x;
const dot = (p: Point, q: Point): number => p.x * q.x + p.y * q.y;
const minus = (p: Point, q: Point): Point => ({ x: p.x - q.x, y: p.y - q.y });

function hodograph(s: Seg): Seg {
  const n = s.length - 1;
  return s.slice(1).map((p, i) => ({ x: n * (p.x - s[i].x), y: n * (p.y - s[i].y) }));
}

const at = (s: Seg, t: number): Point => (s.length === 1 ? s[0] : evalSeg(s, t));
const slopeOf = (s: Seg, t: number): Point => (s.length === 1 ? { x: 0, y: 0 } : derivSeg(s, t));

/** Segments `a` and `b` as a pair to look for contacts on. */
export function curvePair(a: Seg, b: Seg): CurvePair {
  const origin = a[0];
  const localA = a.map((p) => minus(p, origin)), localB = b.map((p) => minus(p, origin));
  let magnitude = 0, extent = 0;
  for (const s of [a, b]) for (const p of s) magnitude = Math.max(magnitude, Math.abs(p.x), Math.abs(p.y));
  for (const s of [localA, localB]) for (const p of s) extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y));
  return {
    origin, a: localA, b: localB, da: hodograph(localA), db: hodograph(localB),
    reach: 1e-12 * extent + 4 * Number.EPSILON * magnitude,
  };
}

const gapAt = ({ a, b }: CurvePair, ta: number, tb: number): Point => minus(evalSeg(a, ta), evalSeg(b, tb));

function apart(pair: CurvePair, ta: number, tb: number): number {
  const gap = gapAt(pair, ta, tb);
  return Math.hypot(gap.x, gap.y);
}

/** The parameter on `s`, whose first derivative is `ds`, of the foot of `p`, searched from `t`. */
export function footOn(s: Seg, ds: Seg, p: Point, t: number): number {
  for (let i = 0; i < STEPS; i++) {
    const d = at(ds, t);
    const next = clampT(t + dot(minus(p, evalSeg(s, t)), d) / (dot(d, d) || 1));
    if (next === t) break;
    t = next;
  }
  return t;
}

/** Newton's method on `a(ta) − b(tb) = 0` from `from`, kept in [0, 1]: the nearest the curves come on the way. */
function crossingNear(pair: CurvePair, from: Params): Params {
  let [ta, tb] = from;
  let best = from, least = Infinity, worse = 0;
  for (let i = 0; i <= STEPS && worse < 3; i++) {
    const gap = gapAt(pair, ta, tb);
    const d = Math.hypot(gap.x, gap.y);
    if (d < least) { least = d; best = [ta, tb]; worse = 0; } else worse++;
    const da = at(pair.da, ta), db = at(pair.db, tb);
    const det = cross(da, db);
    if (d === 0 || det === 0) break;
    const na = clampT(ta - cross(gap, db) / det), nb = clampT(tb - cross(gap, da) / det);
    if (na === ta && nb === tb) break;
    ta = na;
    tb = nb;
  }
  return best;
}

/** Where, near `from`, the curves run parallel with the gap between them square to both; null where the search
 *  leaves [0, 1] or finds no single place. */
function parallelNear(pair: CurvePair, from: Params): Params | null {
  const { da, db } = pair;
  let [ta, tb] = from;
  for (let i = 0; i < STEPS; i++) {
    const gap = gapAt(pair, ta, tb);
    const u = at(da, ta), v = at(db, tb);
    const uu = slopeOf(da, ta), vv = slopeOf(db, tb);
    const f = dot(gap, u), g = cross(u, v);
    const fa = dot(u, u) + dot(gap, uu), fb = -dot(v, u);
    const ga = cross(uu, v), gb = cross(u, vv);
    const det = fa * gb - fb * ga;
    if (!(Math.abs(det) > 0)) return null;
    const na = ta - (f * gb - fb * g) / det, nb = tb - (fa * g - f * ga) / det;
    if (!(na >= -NEAR_T && na <= 1 + NEAR_T && nb >= -NEAR_T && nb <= 1 + NEAR_T)) return null;
    const moved = Math.max(Math.abs(na - ta), Math.abs(nb - tb));
    ta = na;
    tb = nb;
    if (moved < 1e-15) break;
  }
  return ta >= 0 && ta <= 1 && tb >= 0 && tb <= 1 ? [ta, tb] : null;
}

/** Guesses either side of `mid`, where the curves run parallel without meeting, at the two crossings that a gap
 *  closing as the square of the distance from there puts beside it; none where the gap widens instead. */
function besideParallel(pair: CurvePair, [ta, tb]: Params): Params[] {
  const u = at(pair.da, ta), v = at(pair.db, tb);
  const uu = slopeOf(pair.da, ta), vv = slopeOf(pair.db, tb);
  const rate = dot(u, u) / dot(u, v);
  const bend = cross(u, { x: uu.x - rate * rate * vv.x, y: uu.y - rate * rate * vv.y });
  const square = (-2 * cross(u, gapAt(pair, ta, tb))) / bend;
  if (!(square > 0) || !Number.isFinite(square)) return [];
  const d = Math.sqrt(square);
  return [[clampT(ta - d), clampT(tb - d * rate)], [clampT(ta + d), clampT(tb + d * rate)]];
}

/** `found` where the curves meet there to rounding, moved onto the touch it is a rough reading of where they graze. */
function accepted(pair: CurvePair, found: Params): Params | null {
  if (!meetsAt(pair, found)) return null;
  const u = at(pair.da, found[0]), v = at(pair.db, found[1]);
  if (Math.abs(cross(u, v)) > GRAZING * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)) return found;
  const touch = parallelNear(pair, found);
  return touch && Math.abs(touch[0] - found[0]) < NEAR_T && Math.abs(touch[1] - found[1]) < NEAR_T
    && meetsAt(pair, touch) ? touch : found;
}

/** The contacts of the curves near `guess`: where they cross, or where they touch or cross twice close together
 *  when `mayGraze`, that is when their tangents can run parallel around there. */
export function contactsNear(pair: CurvePair, guess: Params, mayGraze: boolean): Params[] {
  const from: Params = [clampT(guess[0]), clampT(guess[1])];
  const out: Params[] = [];
  const settle = (p: Params): void => {
    const c = accepted(pair, p);
    if (c) out.push(c);
  };
  if (mayGraze) {
    const foot: Params = [from[0], footOn(pair.b, pair.db, evalSeg(pair.a, from[0]), from[1])];
    settle(foot);
    const mid = parallelNear(pair, foot);
    if (mid && meetsAt(pair, mid)) return [mid];
    if (mid) for (const side of besideParallel(pair, mid)) settle(crossingNear(pair, side));
  }
  settle(crossingNear(pair, from));
  return out;
}

/** Whether the curves are at one point, to rounding. */
export function meetsAt(pair: CurvePair, p: Params): boolean {
  return apart(pair, ...p) <= pair.reach;
}

/** The contact at an end of one curve, parameter `t` of `a` or of `b`, with the other near `guess`, or none. */
export function contactAtEnd(pair: CurvePair, onA: boolean, t: 0 | 1, guess: number): Params[] {
  const found: Params = onA
    ? [t, footOn(pair.b, pair.db, pair.a[t === 0 ? 0 : pair.a.length - 1], guess)]
    : [footOn(pair.a, pair.da, pair.b[t === 0 ? 0 : pair.b.length - 1], guess), t];
  return meetsAt(pair, found) ? [found] : [];
}

/** Whether contacts `p` and `q` are readings of one: near each other, with the curves together all the way between. */
export function sameContact(pair: CurvePair, p: Params, q: Params): boolean {
  const da = Math.abs(p[0] - q[0]), db = Math.abs(p[1] - q[1]);
  if (da < 1e-7 && db < 1e-7) return true;
  if (da > 1e-3 || db > 1e-3) return false;
  const ta = (p[0] + q[0]) / 2;
  return meetsAt(pair, [ta, footOn(pair.b, pair.db, evalSeg(pair.a, ta), (p[1] + q[1]) / 2)]);
}

/** The crossing at `p`. */
export function crossingAt({ a, origin }: CurvePair, [ta, tb]: Params): SegmentCrossing {
  const { x, y } = evalSeg(a, ta);
  return { ta, tb, x: x + origin.x, y: y + origin.y };
}
