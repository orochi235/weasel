/**
 * A run of consecutive segments of a decoded subpath, measured by arc length:
 * where it is, and which way it heads, any distance along it. Curves are
 * measured by sampling, and points are then found on the curve itself, so a
 * point is exact and only its distance along the run is approximate.
 */
import { isStraightSegment, type PenAnchor } from './anchors';
import { cubicPointAt, cubicTravelAt, type Point } from './cubicMath';
import { lerp } from '../scalar';

const LENGTH_SAMPLES = 48;

interface Seg {
  a: Point;
  c1: Point;
  c2: Point;
  b: Point;
  straight: boolean;
  /** Where the segment starts along the run. */
  from: number;
  len: number;
  /** Arc length to each of `LENGTH_SAMPLES + 1` evenly spaced parameters. */
  table: number[];
}

/** A run's measure: its length, and its point and unit heading at any
 *  distance along it. */
export interface ArcRun {
  length: number;
  /** How far along the run each anchor between its ends lies, ascending. */
  joints: readonly number[];
  pointAt(s: number): Point;
  hasCurve(from: number, to: number): boolean;
  /** The unit direction of travel at `s`. At a joint between segments it is
   *  the later segment's unless `arriving`, when it is the earlier one's; at a
   *  reversal inside a segment it is the travel just after `s`, or just before
   *  it when `arriving`. */
  headingAt(s: number, arriving?: boolean): Point;
}

const unit = (x: number, y: number): Point => {
  const len = Math.hypot(x, y);
  return len === 0 ? { x: 0, y: 0 } : { x: x / len, y: y / len };
};

function headingOn(seg: Seg, t: number, arriving: boolean): Point {
  const chord = unit(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
  if (seg.straight) return chord;
  return cubicTravelAt(seg.a, seg.c1, seg.c2, seg.b, t, arriving) ?? chord;
}

function measure(a: PenAnchor, b: PenAnchor, from: number): Seg {
  const c1 = a.outHandle ?? a;
  const c2 = b.inHandle ?? b;
  const straight = isStraightSegment(a, b);
  const table = [0];
  if (straight) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let k = 1; k <= LENGTH_SAMPLES; k++) table.push((len * k) / LENGTH_SAMPLES);
  } else {
    let prev: Point = a;
    let len = 0;
    for (let k = 1; k <= LENGTH_SAMPLES; k++) {
      const p = cubicPointAt(a, c1, c2, b, k / LENGTH_SAMPLES);
      len += Math.hypot(p.x - prev.x, p.y - prev.y);
      table.push(len);
      prev = p;
    }
  }
  return { a, c1, c2, b, straight, from, len: table[LENGTH_SAMPLES], table };
}

/** The parameter on `seg` lying `d` along it. */
function paramAt(seg: Seg, d: number): number {
  const { table } = seg;
  if (seg.len === 0) return 0;
  let lo = 0;
  let hi = LENGTH_SAMPLES;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid] <= d) lo = mid;
    else hi = mid;
  }
  const span = table[hi] - table[lo];
  const f = span === 0 ? 0 : (d - table[lo]) / span;
  return Math.min(1, Math.max(0, (lo + f) / LENGTH_SAMPLES));
}

/** The run through `anchors[from..to]` of `sub`, indices taken modulo its
 *  length so a closed subpath's run may wrap past its end. */
export function arcRun(sub: readonly PenAnchor[], from: number, to: number): ArcRun {
  const n = sub.length;
  const segs: Seg[] = [];
  let length = 0;
  for (let i = from; i < to; i++) {
    const seg = measure(sub[i % n], sub[(i + 1) % n], length);
    segs.push(seg);
    length += seg.len;
  }
  const locate = (s: number, arriving: boolean): { seg: Seg; t: number } => {
    const d = Math.min(Math.max(s, 0), length);
    // Ends never decrease along the run, so the first segment not ending before `d` is found by halving.
    let k = 0, hi = segs.length - 1;
    while (k < hi) {
      const mid = (k + hi) >> 1;
      const end = segs[mid].from + segs[mid].len;
      if (arriving ? end < d : end <= d) k = mid + 1; else hi = mid;
    }
    // A segment of no length has no heading: take its nearest neighbor of some length, on the side asked for first.
    if (segs[k].len === 0) k = nonzeroFrom(k, arriving ? -1 : 1) ?? nonzeroFrom(k, arriving ? 1 : -1) ?? k;
    const seg = segs[k];
    // At a segment's end, subtracting its start can round short of its length, a parameter just under 1.
    const t = d >= seg.from + seg.len ? 1 : paramAt(seg, d - seg.from);
    return { seg, t };
  };
  const nonzeroFrom = (k: number, step: number): number | undefined => {
    for (let j = k + step; j >= 0 && j < segs.length; j += step) if (segs[j].len > 0) return j;
    return undefined;
  };
  const start: Point = { x: sub[from % n].x, y: sub[from % n].y };
  const curves = segs.filter((seg) => !seg.straight && seg.len > 0);
  return {
    length,
    joints: segs.slice(1).map((seg) => seg.from),
    hasCurve(from, to) {
      let lo = 0, hi = curves.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (curves[mid].from + curves[mid].len <= from) lo = mid + 1;
        else hi = mid;
      }
      return lo < curves.length && curves[lo].from < to;
    },
    pointAt(s) {
      if (segs.length === 0) return start;
      const { seg, t } = locate(s, false);
      if (seg.straight) return { x: lerp(seg.a.x, seg.b.x, t), y: lerp(seg.a.y, seg.b.y, t) };
      return cubicPointAt(seg.a, seg.c1, seg.c2, seg.b, t);
    },
    headingAt(s, arriving = false) {
      if (segs.length === 0) return { x: 0, y: 0 };
      const { seg, t } = locate(s, arriving);
      return headingOn(seg, t, arriving);
    },
  };
}
