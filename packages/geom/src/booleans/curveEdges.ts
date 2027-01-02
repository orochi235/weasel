/** The operands' outlines cut at every crossing into edges that meet only at their ends. */

import type { Point } from '../paths/cubicMath';
import { segmentCrossings } from '../intersect/segmentIntersections';
import { type Seg, type Contour, evalSeg, subSeg } from './contourSegments';
import { type Outlined, crossingsOutsideStretch, mergeCoincident, sharedStretch, weldOf } from './curveOverlap';
import { type Spread, roundingOf, samePoint, sum } from './rounding';

/** One piece of an outline between two crossings, and where it came from. */
export interface Edge extends Outlined {
  seg: Seg;
  /** Vertex ids of its ends. */
  from: number;
  to: number;
  operand: number;
  /** The whole segment it was cut from, and the parameters it spans on it. */
  source: Seg;
  t0: number;
  t1: number;
  /** Orders edges by where they sit in the input. */
  key: number;
  /** Runs against its source curve. */
  reversed: boolean;
  /** Other pieces lying along this one, each running with it (1) or against it (-1). */
  also?: { edge: Edge; sign: 1 | -1 }[];
}

export interface Arrangement {
  edges: Edge[];
  points: Point[];
  /** The operands' contours as they were cut: a cubic that crosses itself in the pieces it was cut into first. */
  contours: Contour[][];
}

/** Two curves that run nearly along each other cross many times: past the first few, collect up to this many. */
const FIRST_HITS = 16;
const NEAR_HITS = 256;
const END_T = 1e-9;

/** A place segments end, and how far rounding can have moved it. */
interface Corner { p: Point; spread: Spread; outlines: Set<number> }

const placeOf = (p: Point): string => `${p.x},${p.y}`;

/**
 * The points edges meet at. Points no farther apart than rounding explains are
 * one vertex, but two corners of one contour never are, however near: joined,
 * a small contour would close up to nothing.
 */
class Vertices {
  readonly points: Point[] = [];
  private readonly corners = new Map<string, number>();
  private readonly spreads: Spread[] = [];
  private readonly outlines: Set<number>[] = [];
  private readonly grid = new Map<string, number[]>();
  private readonly cell: number;

  constructor(refs: readonly SegRef[]) {
    const corners = new Map<string, Corner>();
    let reach = 0;
    for (const { seg, outline, rounding: { stored } } of refs) {
      reach = Math.max(reach, stored.x, stored.y);
      for (const p of [seg[0], seg[seg.length - 1]]) {
        const c = corners.get(placeOf(p));
        if (!c) corners.set(placeOf(p), { p, spread: stored, outlines: new Set([outline]) });
        else {
          c.outlines.add(outline);
          c.spread = { x: Math.max(c.spread.x, stored.x), y: Math.max(c.spread.y, stored.y) };
        }
      }
    }
    this.cell = 2 * reach || 1;
    for (const [place, c] of corners) {
      const near = this.near(c.p, c.spread, c.outlines);
      if (near >= 0) for (const o of c.outlines) this.outlines[near].add(o);
      this.corners.set(place, near >= 0 ? near : this.add(c.p, c.spread, c.outlines));
    }
  }

  /** The vertex at `p`, a segment's end or a point where two outlines meet, new when none is near enough. */
  at(p: Point, spread: Spread): number {
    const corner = this.corners.get(placeOf(p));
    if (corner !== undefined) return corner;
    const near = this.near(p, spread, null);
    return near >= 0 ? near : this.add(p, spread, new Set());
  }

  /** The nearest vertex rounding could have parted from `p` that is a corner of none of `apart`, or -1. */
  private near(p: Point, spread: Spread, apart: ReadonlySet<number> | null): number {
    const gx = Math.floor(p.x / this.cell), gy = Math.floor(p.y / this.cell);
    let best = -1, least = Infinity;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const i of this.grid.get(`${gx + dx},${gy + dy}`) ?? []) {
          const q = this.points[i];
          const d = Math.hypot(q.x - p.x, q.y - p.y);
          if (d >= least || !samePoint(q.x - p.x, q.y - p.y, sum(spread, this.spreads[i]))) continue;
          if (apart && [...apart].some((o) => this.outlines[i].has(o))) continue;
          best = i;
          least = d;
        }
      }
    }
    return best;
  }

  private add(p: Point, spread: Spread, outlines: Set<number>): number {
    const i = this.points.length;
    this.points.push({ x: p.x, y: p.y });
    this.spreads.push(spread);
    this.outlines.push(outlines);
    const key = `${Math.floor(p.x / this.cell)},${Math.floor(p.y / this.cell)}`;
    const cell = this.grid.get(key);
    if (cell) cell.push(i); else this.grid.set(key, [i]);
    return i;
  }
}

interface SegRef extends Outlined {
  seg: Seg;
  operand: number;
  index: number;
  count: number;
  box: [number, number, number, number];
}

function refsOf(operands: readonly Contour[][], frames: readonly (Point | undefined)[]): SegRef[] {
  const out: SegRef[] = [];
  let outline = -1;
  operands.forEach((contours, operand) => contours.forEach((c) => {
    outline++;
    c.forEach((seg, index) => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of seg) {
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
        y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
      }
      const rounding = roundingOf(seg, frames[operand]);
      out.push({ seg, operand, outline, rounding, index, count: c.length, box: [x0, y0, x1, y1] });
    });
  }));
  return out;
}

const adjacent = (a: SegRef, b: SegRef): boolean => {
  if (a.outline !== b.outline) return false;
  const d = Math.abs(a.index - b.index);
  return d === 1 || d === a.count - 1;
};

/**
 * Where a cubic crosses itself, as its two parameters there, or null when it does not.
 * In power form `a t³ + b t² + c t + d`, P(s) = P(t) with s ≠ t gives `a (σ² − π) + b σ + c = 0`
 * for σ = s + t and π = s t; crossing it with `a` gives σ, and then π.
 */
function selfCrossing(seg: Seg): [number, number] | null {
  if (seg.length < 4) return null;
  const [p0, p1, p2, p3] = seg;
  const ax = -p0.x + 3 * p1.x - 3 * p2.x + p3.x, ay = -p0.y + 3 * p1.y - 3 * p2.y + p3.y;
  const bx = 3 * (p0.x - 2 * p1.x + p2.x), by = 3 * (p0.y - 2 * p1.y + p2.y);
  const cx = 3 * (p1.x - p0.x), cy = 3 * (p1.y - p0.y);
  const ab = ax * by - ay * bx, aa = ax * ax + ay * ay;
  const scale = Math.max(aa, bx * bx + by * by, cx * cx + cy * cy);
  if (!(Math.abs(ab) > 1e-12 * scale) || !(aa > 0)) return null;
  const sum = -(ax * cy - ay * cx) / ab;
  const product = sum * sum + ((bx * sum + cx) * ax + (by * sum + cy) * ay) / aa;
  const disc = sum * sum - 4 * product;
  if (!(disc > 0)) return null;
  const root = Math.sqrt(disc);
  const t1 = (sum - root) / 2, t2 = (sum + root) / 2;
  if (t1 <= 1e-6 || t2 >= 1 - 1e-6 || t2 - t1 <= 1e-6) return null;
  return [t1, t2];
}

/**
 * `seg`, or a cubic that crosses itself cut where it does and halfway round
 * its loop, so no piece crosses itself and the crossing is a shared end.
 */
function unlooped(seg: Seg): Seg[] {
  const ts = selfCrossing(seg);
  if (!ts) return [seg];
  const [t1, t2] = ts;
  const a = evalSeg(seg, t1), b = evalSeg(seg, t2);
  const x = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m = evalSeg(seg, (t1 + t2) / 2);
  const stops = [{ t: 0, p: seg[0] }, { t: t1, p: x }, { t: (t1 + t2) / 2, p: m }, { t: t2, p: x }, { t: 1, p: seg[3] }];
  const out: Seg[] = [];
  for (let k = 0; k + 1 < stops.length; k++) {
    const piece = subSeg(seg, stops[k].t, stops[k + 1].t, stops[k].p, stops[k + 1].p);
    if (piece) out.push(piece);
  }
  return out;
}

/** Each pair of `refs` whose boxes come within the farther of their roundings, found by a sweep in x. */
function nearPairs(refs: readonly SegRef[], visit: (i: number, j: number) => void): void {
  let widest = 0;
  for (const { rounding: { stored } } of refs) widest = Math.max(widest, stored.x);
  const order = refs.map((_, i) => i).sort((i, j) => refs[i].box[0] - refs[j].box[0]);
  for (let p = 0; p < order.length; p++) {
    const i = order[p], a = refs[i].box, { stored: sa } = refs[i].rounding;
    for (let q = p + 1; q < order.length; q++) {
      const j = order[q], b = refs[j].box, { stored: sb } = refs[j].rounding;
      if (b[0] > a[2] + sa.x + widest) break;
      const slack = sa.y + sb.y;
      if (b[0] > a[2] + sa.x + sb.x || a[1] > b[3] + slack || b[1] > a[3] + slack) continue;
      visit(Math.min(i, j), Math.max(i, j));
    }
  }
}

/**
 * Every segment of every operand cut where any other crosses or touches it,
 * or starts or stops running along it, the cut ends snapped to shared
 * vertices; pieces that lie along each other are one edge. A cubic that
 * crosses itself is cut there first. `frames` says where each operand's
 * coordinates are measured from, or nothing for one whose coordinates are exact.
 */
export function cutEdges(given: readonly Contour[][], frames: readonly (Point | undefined)[]): Arrangement {
  const contours = given.map((cs) => cs.map((c) => c.flatMap(unlooped)));
  const refs = refsOf(contours, frames);
  // Holds every segment's ends, so a crossing that lands on one takes its exact position.
  const verts = new Vertices(refs);
  const ends = refs.map(({ seg, rounding }) => [verts.at(seg[0], rounding.stored), verts.at(seg[seg.length - 1], rounding.stored)]);
  const stops: { t: number; v: number }[][] = refs.map(() => []);

  nearPairs(refs, (i, j) => {
    const a = refs[i], b = refs[j];
    const weld = weldOf(a, b);
    const shared = sharedStretch(a.seg, b.seg, weld);
    if (shared) {
      for (const end of shared) {
        const v = verts.at(end.p, a.rounding.stored);
        stops[i].push({ t: end.ta, v });
        stops[j].push({ t: end.tb, v });
      }
    }
    let hits = shared ? crossingsOutsideStretch(a.seg, b.seg, shared) : segmentCrossings(a.seg, b.seg, FIRST_HITS);
    if (!shared && hits.length >= FIRST_HITS) hits = segmentCrossings(a.seg, b.seg, NEAR_HITS);
    const near = adjacent(a, b);
    const spread = { x: weld.x / 2, y: weld.y / 2 };
    for (const h of hits) {
      if (near && ((h.ta > 1 - END_T && h.tb < END_T) || (h.ta < END_T && h.tb > 1 - END_T))) continue;
      const v = verts.at(h, spread);
      stops[i].push({ t: h.ta, v });
      stops[j].push({ t: h.tb, v });
    }
  });

  const edges: Edge[] = [];
  refs.forEach((ref, i) => {
    const { seg } = ref;
    const list = [{ t: 0, v: ends[i][0] }, ...stops[i].sort((p, q) => p.t - q.t), { t: 1, v: ends[i][1] }];
    // The same vertex twice in a row is one stop, the segment's own end kept over a crossing.
    const kept = [list[0]];
    for (let k = 1; k < list.length; k++) {
      const s = list[k];
      if (s.v !== kept[kept.length - 1].v) kept.push(s);
      else if (k === list.length - 1 && kept.length > 1) kept[kept.length - 1] = s;
    }
    // A segment that leaves a vertex and comes back to it with no stop between is a loop of its own.
    if (kept.length === 1 && seg.length > 2) kept.push(list[list.length - 1]);
    for (let k = 0; k + 1 < kept.length; k++) {
      const a = kept[k], b = kept[k + 1];
      const piece = a.t === 0 && b.t === 1 ? seg.slice() : subSeg(seg, a.t, b.t, verts.points[a.v], verts.points[b.v]);
      if (!piece) continue;
      piece[0] = verts.points[a.v];
      piece[piece.length - 1] = verts.points[b.v];
      edges.push({ seg: piece, from: a.v, to: b.v, operand: ref.operand, outline: ref.outline, rounding: ref.rounding, source: seg, t0: a.t, t1: b.t, key: i + a.t * 0.5, reversed: false });
    }
  });
  return { edges: mergeCoincident(edges), points: verts.points, contours };
}
