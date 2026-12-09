import type { PenAnchor } from './anchors';
import { cubicPointAt, type Point } from './cubicMath';
import { fitCubicWithTangents } from './schneiderFit';
import { lerp } from '../scalar';

const SAMPLES_PER_SEGMENT = 16;
const SPLIT_SEARCH_STEPS = 40;

/**
 * Controls for the one cubic that replaces `prev → removed → next` when
 * `removed` is deleted. The new controls keep the directions the curve leaves
 * `prev` and arrives at `next` with, and their lengths are least-squares fitted
 * to samples of the two segments being replaced, so the curve keeps its shape
 * as closely as one cubic can. Where `removed` was inserted by splitting a
 * cubic, the original cubic comes back.
 */
export function fitCubicThroughDeletion(
  prev: PenAnchor,
  removed: PenAnchor,
  next: PenAnchor,
): { c1: Point; c2: Point } {
  const first = segmentControls(prev, removed);
  const second = segmentControls(removed, next);
  const samples = [...sampleCubic(first), ...sampleCubic(second).slice(1)];
  // A handle on its anchor names no length to fit: the cubic split from one holding it there keeps
  // it there, so such an end is tried both held on its anchor and fitted along its fallback direction.
  const starts = leavingDirections(first);
  const ends = leavingDirections(reversed(second));
  let best: { c1: Point; c2: Point; error: number } | null = null;
  for (const tStart of starts) {
    for (const tEnd of ends) {
      const fit = fitSpan(samples, prev, removed, next, tStart, tEnd);
      if (!best || fit.error < best.error) best = fit;
    }
  }
  return { c1: best!.c1, c2: best!.c2 };
}

/** The cubic from `prev` to `next` leaving along `tStart` and arriving along `tEnd`, a zero vector
 *  holding that handle on its anchor, that best fits `samples`, with its squared error. */
function fitSpan(
  samples: readonly Point[], prev: PenAnchor, removed: PenAnchor, next: PenAnchor, tStart: Point, tEnd: Point,
): { c1: Point; c2: Point; error: number } {
  // Each half is sampled evenly in its own parameter, so on the merged curve
  // the samples sit at a piecewise-linear parameter that breaks at the
  // removed anchor's `s`. Search for the `s` the samples fit best.
  const fitAt = (s: number) => {
    const params = splitParams(s);
    const fit = fitCubicWithTangents(samples, tStart, tEnd, { params, passes: 0 });
    return { fit, error: squaredError(samples, params, prev, fit.cp1, fit.cp2, next) };
  };
  let lo = 0.02;
  let hi = 0.98;
  const phi = (Math.sqrt(5) - 1) / 2;
  let m1 = hi - phi * (hi - lo);
  let m2 = lerp(lo, hi, phi);
  let e1 = fitAt(m1).error;
  let e2 = fitAt(m2).error;
  for (let i = 0; i < SPLIT_SEARCH_STEPS; i++) {
    if (e1 < e2) {
      hi = m2; m2 = m1; e2 = e1;
      m1 = hi - phi * (hi - lo); e1 = fitAt(m1).error;
    } else {
      lo = m1; m1 = m2; e1 = e2;
      m2 = lerp(lo, hi, phi); e2 = fitAt(m2).error;
    }
  }
  // A split leaves the removed anchor's handles in the ratio s : 1 - s, which names
  // an `s` near either end that the search's bracket does not reach.
  let s = (lo + hi) / 2;
  const implied = impliedSplit(removed);
  if (implied !== null && fitAt(implied).error < fitAt(s).error) s = implied;
  const params = splitParams(s);
  const { cp1, cp2 } = fitCubicWithTangents(samples, tStart, tEnd, { params });
  return { c1: cp1, c2: cp2, error: squaredError(samples, params, prev, cp1, cp2, next) };
}

/** The split parameter `anchor`'s handles imply, `|in| / (|in| + |out|)`, or null
 *  when it lacks one or they do not lie on one line through it. */
function impliedSplit(anchor: PenAnchor): number | null {
  const { inHandle: a, outHandle: b } = anchor;
  if (!a || !b) return null;
  const ix = anchor.x - a.x, iy = anchor.y - a.y;
  const ox = b.x - anchor.x, oy = b.y - anchor.y;
  const li = Math.hypot(ix, iy), lo = Math.hypot(ox, oy);
  if (!(li > 0 && lo > 0) || ix * ox + iy * oy <= 0 || Math.abs(ix * oy - iy * ox) > 1e-6 * li * lo) return null;
  return li / (li + lo);
}

type Cubic = [Point, Point, Point, Point];

function splitParams(s: number): number[] {
  const out: number[] = [];
  for (let i = 0; i <= SAMPLES_PER_SEGMENT; i++) out.push((s * i) / SAMPLES_PER_SEGMENT);
  for (let i = 1; i <= SAMPLES_PER_SEGMENT; i++) out.push(s + ((1 - s) * i) / SAMPLES_PER_SEGMENT);
  return out;
}

function squaredError(
  samples: readonly Point[],
  params: readonly number[],
  p0: Point, p1: Point, p2: Point, p3: Point,
): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const q = cubicPointAt(p0, p1, p2, p3, params[i]);
    sum += (q.x - samples[i].x) ** 2 + (q.y - samples[i].y) ** 2;
  }
  return sum;
}

function segmentControls(a: PenAnchor, b: PenAnchor): Cubic {
  return [
    { x: a.x, y: a.y },
    a.outHandle ?? { x: a.x, y: a.y },
    b.inHandle ?? { x: b.x, y: b.y },
    { x: b.x, y: b.y },
  ];
}

function sampleCubic([p0, p1, p2, p3]: Cubic): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= SAMPLES_PER_SEGMENT; i++) {
    out.push(cubicPointAt(p0, p1, p2, p3, i / SAMPLES_PER_SEGMENT));
  }
  return out;
}

function reversed([p0, p1, p2, p3]: Cubic): Cubic {
  return [p3, p2, p1, p0];
}

/** The directions to try fitting the handle the cubic leaves `p0` with: toward the
 *  first control that is not on top of it, the way a cubic's derivative degenerates,
 *  and a zero vector, holding the handle on `p0`, too when its own control is there. */
function leavingDirections([p0, ...rest]: Cubic): Point[] {
  const out: Point[] = [];
  if (Math.hypot(rest[0].x - p0.x, rest[0].y - p0.y) <= 1e-9) out.push({ x: 0, y: 0 });
  for (const p of rest) {
    const dx = p.x - p0.x;
    const dy = p.y - p0.y;
    const len = Math.hypot(dx, dy);
    if (len > 1e-9) return [...out, { x: dx / len, y: dy / len }];
  }
  return out.length > 0 ? out : [{ x: 0, y: 0 }];
}
