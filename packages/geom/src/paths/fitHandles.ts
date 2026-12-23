/**
 * How far a cubic and a run of samples stray from each other, and the handle
 * lengths that bring them closest: the measure and the search behind
 * `fitPointRun`. Both work on flattened cubics and on the run as a polyline.
 */
import type { Point } from './cubicMath';
import { pointSegmentDistance2 } from '../points2';

/** A cubic's two handles. */
export interface Handles {
  cp1: Point;
  cp2: Point;
}

/** Handle lengths tried on each axis of the coarse search, as shares of the chord. */
const GRID = [0.02, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1.05];
/** Most steps of the pattern search after the coarse one. */
const MAX_STEPS = 60;
/** Segments the cubic is flattened to while the search compares handle lengths. */
const SEARCH_FLAT = 48;
/** The search stops once the run and the cubic are within this share of the tolerance. */
const TARGET = 0.9;
/** A least-squares fit farther than this many tolerances from the run is not searched around. */
const SEARCH_REACH = 4;
/** A coarse best farther than this many tolerances is not worth refining. */
const GIVE_UP = 2;
/** How far a flattened cubic may sit from the cubic, as a share of the tolerance, when checking a fit. */
const CHECK_SAG = 1 / 16;
const MAX_CHECK_FLAT = 512;

/** `pts` as interleaved `x, y`. */
export function packRun(pts: readonly Point[]): Float64Array {
  const run = new Float64Array(2 * pts.length);
  pts.forEach((p, i) => { run[2 * i] = p.x; run[2 * i + 1] = p.y; });
  return run;
}

/**
 * Whether the cubic from `a` to `e` lies within `tol` of the polyline through
 * `run`, and every sample of `run` within `tol` of it. The samples hold the
 * run to the cubic; the other way holds the cubic to the run, which a cubic
 * bulging across a sparsely sampled flat fails. A run may double back along
 * the cubic, but one that laps a loop more times than the cubic does fails,
 * since the two fill differently. The cubic is flattened finely
 * enough that its chords stay within a sixteenth of `tol` of it, and that
 * much is taken off the bound.
 */
export function cubicWithin(run: Float64Array, a: Point, cp1: Point, cp2: Point, e: Point, tol: number): boolean {
  // A chord of a cubic split N ways sits within max|B''| / 8N² of it, and |B''| is at most 6 × the larger second difference.
  const bend = 6 * Math.max(Math.hypot(a.x - 2 * cp1.x + cp2.x, a.y - 2 * cp1.y + cp2.y), Math.hypot(cp1.x - 2 * cp2.x + e.x, cp1.y - 2 * cp2.y + e.y));
  const n = Math.min(MAX_CHECK_FLAT, Math.max(8, Math.ceil(Math.sqrt(bend / (8 * CHECK_SAG * tol)))));
  const sag = bend / (8 * n * n);
  const bound = tol - sag;
  if (bound <= 0) return false;
  const flat = new Float64Array(2 * (n + 1));
  flatten(a, cp1, cp2, e, flat);
  return worstFromPolyline(run, flat, bound) <= bound && worstFromPolyline(flat, run, bound) <= bound && sweepAlike(run, flat, tol);
}

/** Whether two polylines between the same ends sweep signed areas as near as any two do that stay `tol` apart along
 *  their whole length: the strip between them, `tol` wide and as long as their mean. */
function sweepAlike(p: Float64Array, q: Float64Array, tol: number): boolean {
  const [areaP, lengthP] = sweep(p), [areaQ, lengthQ] = sweep(q);
  return Math.abs(areaP - areaQ) <= (tol * (lengthP + lengthQ)) / 2;
}

/** The signed area `line` sweeps about its first point, and its length. */
function sweep(line: Float64Array): [area: number, length: number] {
  const [ox, oy] = line;
  let twice = 0, length = 0;
  for (let i = 2; i < line.length; i += 2) {
    const px = line[i - 2] - ox, py = line[i - 1] - oy, x = line[i] - ox, y = line[i + 1] - oy;
    twice += px * y - py * x;
    length += Math.hypot(x - px, y - py);
  }
  return [twice / 2, length];
}

/**
 * The handle lengths, directions held, that bring the run nearest the cubic
 * both ways: a coarse grid, then a pattern search from its best; null when
 * even the best of the grid is far off. Least squares minimizes the sum, so
 * its worst sample can sit well outside a tolerance other lengths meet, often
 * in another basin entirely: a bend near one end wants that end's handle
 * short. The caller checks the result with {@link cubicWithin}.
 */
export function searchHandles(run: Float64Array, a: Point, e: Point, tStart: Point, tEnd: Point, tol: number, from: Handles): Handles | null {
  const chord = Math.hypot(e.x - a.x, e.y - a.y);
  const at = (al: number, be: number): Handles => ({
    cp1: { x: a.x + al * tStart.x, y: a.y + al * tStart.y },
    cp2: { x: e.x + be * tEnd.x, y: e.y + be * tEnd.y },
  });
  const flat = new Float64Array(2 * (SEARCH_FLAT + 1));
  /** How far apart the run and the cubic get, or some figure above `bound` once they pass it. */
  const spread = (al: number, be: number, bound: number) => {
    const { cp1, cp2 } = at(al, be);
    flatten(a, cp1, cp2, e, flat);
    const out = worstFromPolyline(run, flat, bound);
    return out > bound ? out : Math.max(out, worstFromPolyline(flat, run, bound));
  };
  const fromAl = Math.max(0, (from.cp1.x - a.x) * tStart.x + (from.cp1.y - a.y) * tStart.y);
  const fromBe = Math.max(0, (from.cp2.x - e.x) * tEnd.x + (from.cp2.y - e.y) * tEnd.y);
  let al = fromAl, be = fromBe, best = spread(al, be, Infinity);
  if (best > SEARCH_REACH * tol) return null;
  for (const fa of GRID) for (const fb of GRID) {
    const d = spread(fa * chord, fb * chord, best);
    if (d < best) { best = d; al = fa * chord; be = fb * chord; }
  }
  if (best > GIVE_UP * tol) return null;
  let step = chord * 0.05;
  for (let i = 0; i < MAX_STEPS && best > TARGET * tol && step > tol / 32; i++) {
    let moved = false;
    for (const [da, db] of STEPS) {
      const na = al + da * step, nb = be + db * step;
      if (na < 0 || nb < 0) continue;
      const d = spread(na, nb, best);
      if (d < best) { best = d; al = na; be = nb; moved = true; break; }
    }
    if (!moved) step /= 2;
  }
  return at(al, be);
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

/** The cubic at even parameters, as many as `out` holds points, into `out`. */
function flatten(a: Point, cp1: Point, cp2: Point, e: Point, out: Float64Array): void {
  const n = out.length / 2 - 1;
  const ax = e.x - a.x + 3 * (cp1.x - cp2.x), ay = e.y - a.y + 3 * (cp1.y - cp2.y);
  const bx = 3 * (a.x - 2 * cp1.x + cp2.x), by = 3 * (a.y - 2 * cp1.y + cp2.y);
  const cx = 3 * (cp1.x - a.x), cy = 3 * (cp1.y - a.y);
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    out[2 * k] = ((ax * t + bx) * t + cx) * t + a.x;
    out[2 * k + 1] = ((ay * t + by) * t + cy) * t + a.y;
  }
}

/**
 * The farthest any interior point of `from` lies from the polyline through
 * `to`, both interleaved `x, y`; it stops early, with a figure above `bound`,
 * once one is farther than that. Each point starts at the block of edges where
 * the last one landed, then passes any block whose bounding box lies no nearer
 * than the best so far.
 */
function worstFromPolyline(from: Float64Array, to: Float64Array, bound: number): number {
  const edges = to.length / 2 - 1;
  const boxes = edgeBlockBoxes(to, edges);
  const limit = bound * bound;
  const blocks = boxes.length / 4;
  let hint = 0, worst = 0;
  for (let i = 2; i < from.length - 2; i += 2) {
    const px = from[i], py = from[i + 1];
    let near = Infinity, at = hint;
    for (let k = -1; k < blocks; k++) {
      const block = k < 0 ? hint : k;
      if (k === hint || boxDistance2(px, py, boxes, block) >= near) continue;
      for (let j = block * BLOCK, end = Math.min(edges, j + BLOCK); j < end; j++) {
        const d = pointSegmentDistance2(px, py, to[2 * j], to[2 * j + 1], to[2 * j + 2], to[2 * j + 3]);
        if (d < near) { near = d; at = block; }
      }
    }
    hint = at;
    if (near > worst) {
      worst = near;
      if (worst > limit) break;
    }
  }
  return Math.sqrt(worst);
}

/** Edges per bounding box {@link worstFromPolyline} tests before the edges in it. */
const BLOCK = 8;

/** Each run of {@link BLOCK} edges' bounding box, as `minX, minY, maxX, maxY`. */
function edgeBlockBoxes(to: Float64Array, edges: number): Float64Array {
  const blocks = Math.ceil(edges / BLOCK);
  const boxes = new Float64Array(4 * blocks);
  for (let b = 0; b < blocks; b++) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let k = b * BLOCK, last = Math.min(edges, (b + 1) * BLOCK); k <= last; k++) {
      const x = to[2 * k], y = to[2 * k + 1];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    boxes[4 * b] = x0; boxes[4 * b + 1] = y0; boxes[4 * b + 2] = x1; boxes[4 * b + 3] = y1;
  }
  return boxes;
}

function boxDistance2(px: number, py: number, boxes: Float64Array, b: number): number {
  const dx = Math.max(boxes[4 * b] - px, 0, px - boxes[4 * b + 2]);
  const dy = Math.max(boxes[4 * b + 1] - py, 0, py - boxes[4 * b + 3]);
  return dx * dx + dy * dy;
}
