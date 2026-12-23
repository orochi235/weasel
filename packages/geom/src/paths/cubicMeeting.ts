/** Where two curved cubics meet near a guess, and whether they cross there. */
import { cubicEvalAt } from '../curve';
import { clamp01 } from '../scalar';
import type { CubicSegment } from './cubicContours';

type Pt = [number, number];
type C = CubicSegment['c'];

/** A crossing of two curves at `s` on one and `t` on the other. Within `ds` and `dt` of it they cannot be told apart,
 *  so another crossing found that near is this one again. */
export interface Meeting {
  s: number;
  t: number;
  ds: number;
  dt: number;
}

/** How near two crossings found from different guesses are one, where the curves cross at an angle. */
const SAME = 1e-6;
const MAX_STEPS = 100;

const cross = (p: Pt, q: Pt) => p[0] * q[1] - p[1] * q[0];
const dot = (p: Pt, q: Pt) => p[0] * q[0] + p[1] * q[1];
const minus = (p: readonly number[], q: readonly number[]): Pt => [p[0] - q[0], p[1] - q[1]];

/** The crossing of `a` and `b` that `guess` leads to, or null where they come no nearer than `rounding`, how far apart
 *  their coordinates' rounding may leave a point both pass through, or meet there without crossing. */
export function crossingNear(a: C, b: C, guess: Pt, rounding: number): Meeting | null {
  const met = meetingNear(a, b, guess, rounding);
  if (!met) return null;
  const [s, t] = met;
  const da = derivative(a, s), db = derivative(b, t);
  const la = Math.hypot(...da), lb = Math.hypot(...db);
  // A touch is found only to within the root of the rounding, where the tangents have already turned apart by as much.
  const parallel = 16 * Math.sqrt(rounding / Math.max(la, lb));
  if (Math.abs(cross(da, db)) > parallel * la * lb) return { s, t, ds: SAME, dt: SAME };
  // Neither tangent need exist: at a cusp the other curve's is the one to measure from.
  if (lb >= la) return tangentCrossing(a, b, s, t, rounding);
  const swapped = tangentCrossing(b, a, t, s, rounding);
  return swapped && { s, t, ds: swapped.dt, dt: swapped.ds };
}

/** The nearest the curves come to meeting from `guess`, by Newton's method run until it gains nothing, or null when
 *  that is not within `rounding`. */
function meetingNear(a: C, b: C, guess: Pt, rounding: number): Pt | null {
  let [s, t] = guess;
  let best: Pt = guess, least = Infinity;
  // A step can lose ground on the way in, and toward curves that never meet every step does in the end.
  for (let step = 0, lost = 0; step < MAX_STEPS && lost < 3; step++) {
    const f = minus(cubicEvalAt(...a, s), cubicEvalAt(...b, t));
    const gap = Math.hypot(...f);
    if (gap < least) { least = gap; best = [s, t]; lost = 0; } else lost++;
    if (gap === 0) break;
    const da = derivative(a, s), db = derivative(b, t);
    const det = cross(da, db), la = dot(da, da), lb = dot(db, db);
    if (la + lb === 0) break;
    const flat = Math.abs(det) <= 1e-14 * Math.sqrt(la * lb);
    // Parallel tangents close only the gap along them.
    const nextS = clamp01(s - (flat ? dot(f, da) / (la + lb) : cross(f, db) / det));
    const nextT = clamp01(t + (flat ? dot(f, db) / (la + lb) : -cross(f, da) / det));
    if (nextS === s && nextT === t) break;
    s = nextS;
    t = nextT;
  }
  return least <= rounding ? best : null;
}

/** The crossing at `s` on `a` and `t` on `b`, whose tangents there are parallel, or null unless `a` is on one side of `b`
 *  before it and the other after: a touch, a run they share, and an end that comes in along the other all are not. */
function tangentCrossing(a: C, b: C, s: number, t: number, rounding: number): Meeting | null {
  const before = sideAway(a, b, s, t, -1, rounding);
  const after = before && sideAway(a, b, s, t, 1, rounding);
  if (!before || !after || before.left === after.left) return null;
  return { s, t, ds: Math.max(before.ds, after.ds), dt: Math.max(before.dt, after.dt) };
}

/** Which side of `b` curve `a` leaves (`s`, `t`) on, going `way` along `a`, and how far along each the two are apart by
 *  more than rounding. Null when they still are not a tenth of the way along `a`, or one ends first. */
function sideAway(a: C, b: C, s: number, t: number, way: 1 | -1, rounding: number): { left: boolean; ds: number; dt: number } | null {
  let at = t;
  for (let ds = SAME; ds <= 0.1; ds *= 4) {
    const from = s + way * ds;
    if (from < 0 || from > 1) return null;
    const p = cubicEvalAt(...a, from);
    // The point of `b` nearest `p`, starting as far on as `b` has gone so far.
    at = clamp01(t + 4 * (at - t));
    for (let step = 0; step < 8; step++) {
      const d = derivative(b, at);
      const next = at + dot(minus(p, cubicEvalAt(...b, at)), d) / dot(d, d);
      if (!(next >= 0 && next <= 1)) return null;
      const still = Math.abs(next - at) < 1e-15;
      at = next;
      if (still) break;
    }
    const d = derivative(b, at);
    const off = cross(d, minus(p, cubicEvalAt(...b, at))) / Math.hypot(...d);
    if (Math.abs(off) > 4 * rounding) return { left: off > 0, ds, dt: Math.abs(at - t) };
  }
  return null;
}

function derivative(c: C, t: number): Pt {
  const u = 1 - t;
  const a = 3 * u * u, b = 6 * u * t, e = 3 * t * t;
  return [
    a * (c[2] - c[0]) + b * (c[4] - c[2]) + e * (c[6] - c[4]),
    a * (c[3] - c[1]) + b * (c[5] - c[3]) + e * (c[7] - c[5]),
  ];
}
