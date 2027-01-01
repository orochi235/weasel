import { createBvh } from '../bvh/bvh';
/**
 * The faces paths' outlines cut the plane into, with curves kept: the
 * arrangement is cut and traced on a fine flattening, so its topology is that
 * of straight lines, and each face's boundary is written back as pieces of
 * the input curves running between the flattening's crossings.
 */

import type { Path, PathFillRule } from '../path';
import { type Contour, type Seg, clockwiseFirst, evalSeg, subSeg } from './contourSegments';
import { parseContours, extentOf, flatteningFor } from './contours';
import { type Rounding, frameOf, roundingOf, sweptArea } from './rounding';
import type { Point } from '../paths/cubicMath';
import { type Along, type LineSeg, linkFaces } from './arrangement';
import { arrangePlanar } from './planarArrangement';
import { type Cycles, type Linked, cycleBounds, cyclesOf, cycleWindings, leftmost } from './faceCycles';
import { type Polish, type PolishStats, polishCrossings } from './crossingPolish';
import { lerp } from '../scalar';
import { sharedChordStops } from './sharedChords';

/** Two faces whose boundaries share `length` of edge; `a` is -1 for the uncovered side, else `a < b`. */
export interface FaceNeighbor {
  a: number;
  b: number;
  length: number;
}

export interface CurveFace {
  /** The outer loop, then the holes, each with the face on its left. */
  loops: Contour[];
  /** The inputs covering it, ascending. */
  sources: number[];
}

export interface CurveFaceSet {
  faces: CurveFace[];
  neighbors: FaceNeighbor[];
  /** Per input, whether its largest contour turns with its fill on the right. */
  clockwise: boolean[];
  polish: PolishStats;
}

/** The flattening the arrangement is cut from: each chord, the input segment it lies along, and its parameters there. */
interface Flat {
  lines: LineSeg[];
  segs: Seg[];
  operand: number[];
  seg: Int32Array;
  t0: Float64Array;
  t1: Float64Array;
  /** Per input segment, how far its chords may lie from it. */
  tolerance: Float64Array;
  /** Per input segment, which contour it is on, counted across the operands. */
  outline: number[];
  rounding: Rounding[];
}

const MAX_CHORDS = 1024;

/** How many chords keep a Bézier within `tol` of its flattening: degree·(degree − 1)/8 of its largest second difference over n². */
function chords(s: Seg, tol: number): number {
  if (s.length === 2) return 1;
  let m = 0;
  for (let i = 0; i + 2 < s.length; i++) {
    m = Math.max(m, Math.hypot(s[i + 2].x - 2 * s[i + 1].x + s[i].x, s[i + 2].y - 2 * s[i + 1].y + s[i].y));
  }
  const d = s.length - 1;
  const n = Math.max(1, Math.ceil(Math.sqrt((d * (d - 1) * m) / (8 * tol))));
  if (n > MAX_CHORDS) {
    const finest = (d * (d - 1) * m) / (8 * MAX_CHORDS * MAX_CHORDS);
    throw new RangeError(`flattenTolerance ${tol} needs ${n} chords on one segment, past ${MAX_CHORDS}; use ${finest} or more`);
  }
  return n;
}

function flatten(operands: readonly Contour[][], frames: readonly Point[], tol: number): Flat {
  const lines: LineSeg[] = [], segs: Seg[] = [], operand: number[] = [], outline: number[] = [], rounding: Rounding[] = [];
  const seg: number[] = [], t0: number[] = [], t1: number[] = [], tolerance: number[] = [];
  const counts: number[] = [];
  let contour = -1;
  operands.forEach((contours, k) => contours.forEach((c) => {
    contour++;
    const fine = flatteningFor(c, tol, ALONE);
    for (const s of c) {
      segs.push(s);
      operand.push(k);
      outline.push(contour);
      rounding.push(roundingOf(s, frames[k]));
      tolerance.push(fine);
      counts.push(chords(s, fine));
    }
  }));
  const shared = sharedChordStops(segs.map((s, i) => ({ seg: s, outline: outline[i], rounding: rounding[i], count: counts[i] })));
  const endpoints = sharedEndpoints(segs, outline, shared);
  segs.forEach((s, id) => {
    const noise = rounding[id].computed;
    const stops = shared.get(id);
    const n = stops ? stops.length - 1 : counts[id];
    const moved = endpoints.get(outline[id]);
    const endpoint = (p: Point) => moved?.get(`${p.x},${p.y}`) ?? p;
    let p = endpoint(s[0]), t = 0;
    for (let i = 1; i <= n; i++) {
      const stop = stops?.[i];
      const next = i === n ? 1 : stop?.t ?? i / n;
      const q = i === n ? endpoint(s[s.length - 1]) : stop?.point ?? evalSeg(s, next);
      lines.push({ ax: p.x, ay: p.y, bx: q.x, by: q.y, noise });
      seg.push(id);
      t0.push(t);
      t1.push(next);
      p = q;
      t = next;
    }
  });
  return {
    lines, segs, operand, outline, rounding, tolerance: Float64Array.from(tolerance),
    seg: Int32Array.from(seg), t0: Float64Array.from(t0), t1: Float64Array.from(t1),
  };
}

/** Edges attached to a shared stretch follow its canonical endpoint, too. */
function sharedEndpoints(
  segs: readonly Seg[], outlines: readonly number[], shared: ReturnType<typeof sharedChordStops>,
): Map<number, Map<string, Point>> {
  const out = new Map<number, Map<string, Point>>();
  for (const [id, stops] of shared) {
    const seg = segs[id], outline = outlines[id];
    for (const [source, target] of [[seg[0], stops[0].point], [seg[seg.length - 1], stops[stops.length - 1].point]]) {
      if (source.x === target.x && source.y === target.y) continue;
      let points = out.get(outline);
      if (!points) { points = new Map(); out.set(outline, points); }
      points.set(`${source.x},${source.y}`, target);
    }
  }
  return out;
}

/** Per edge, `[input, count]` pairs: how many times each input's outline runs along it, start to end. */
function runsOf(along: readonly Along[][], flat: Flat): number[][] {
  return along.map((list) => {
    const out: number[] = [];
    for (const a of list) {
      const k = flat.operand[flat.seg[a.seg]];
      const d = a.s0 < a.s1 ? 1 : -1;
      let i = 0;
      while (i < out.length && out[i] !== k) i += 2;
      if (i < out.length) out[i + 1] += d; else out.push(k, d);
    }
    return out;
  });
}

const filled = (w: number, rule: PathFillRule): boolean => (rule === 'evenodd' ? (w & 1) !== 0 : w !== 0);

/** A cycle's cover as a key shared by all cycles with the same filled inputs. */
function coverKey(winding: ReadonlyMap<number, number>, rules: readonly PathFillRule[]): string {
  const sources: number[] = [];
  for (const [input, count] of winding) if (filled(count, rules[input])) sources.push(input);
  return sources.sort((a, b) => a - b).join(',');
}

interface Kept extends Linked {
  along: Along[][];
  /** Per half-edge, the cover key of the face on its left. */
  key: string[];
}

/** The arrangement less the edges whose two sides have the same cover, which bound nothing. */
function bounding(a: Linked & { along: Along[][] }, c: Cycles, keys: readonly string[]): Kept {
  const origin: number[] = [], along: Along[][] = [], key: string[] = [];
  for (let e = 0; e < a.along.length; e++) {
    const l = keys[c.cycleOf[2 * e]], r = keys[c.cycleOf[2 * e + 1]];
    if (l === r) continue;
    origin.push(a.origin[2 * e], a.origin[2 * e + 1]);
    along.push(a.along[e]);
    key.push(l, r);
  }
  return { xs: a.xs, ys: a.ys, origin, next: linkFaces(a.xs, a.ys, origin), along, key };
}

function ringHolds(a: Linked, cycle: readonly number[], px: number, py: number): boolean {
  let inside = false;
  for (const h of cycle) {
    const x0 = a.xs[a.origin[h]], y0 = a.ys[a.origin[h]];
    const x1 = a.xs[a.origin[h ^ 1]], y1 = a.ys[a.origin[h ^ 1]];
    if ((y0 > py) !== (y1 > py) && px < lerp(x0, x1, (py - y0) / (y1 - y0))) inside = !inside;
  }
  return inside;
}

/** Whether some one contour runs along every edge of `cycle`. */
function oneOutline(a: Kept, flat: Flat, cycle: readonly number[]): boolean {
  const outlines = (h: number) => a.along[h >> 1].map((al) => flat.outline[flat.seg[al.seg]]);
  let common = outlines(cycle[0]);
  for (let i = 1; i < cycle.length && common.length > 0; i++) {
    const here = outlines(cycle[i]);
    common = common.filter((o) => here.includes(o));
  }
  return common.length > 0;
}

/**
 * Per cycle, whether it is no face: a boundary seen from outside, or a region
 * no larger than rounding can leave between outlines that should coincide. One
 * contour's own coordinates are taken as exact, so a face it bounds alone is
 * kept however thin.
 */
function facelessCycles(a: Kept, flat: Flat, c: Cycles): boolean[] {
  return c.cycles.map((cycle, i) => {
    let stored = 0, computed = 0;
    for (const h of cycle) {
      const u = a.origin[h], v = a.origin[h ^ 1];
      const dx = a.xs[v] - a.xs[u], dy = a.ys[v] - a.ys[u];
      const r = flat.rounding[flat.seg[a.along[h >> 1][0].seg]];
      stored += sweptArea(dx, dy, r.stored);
      computed += sweptArea(dx, dy, r.computed);
    }
    if (c.area[i] <= computed) return true;
    return c.area[i] <= stored && !oneOutline(a, flat, cycle);
  });
}

/** Per piece, the smallest bounded cycle of another piece holding it, or -1. */
function hosts(a: Linked, c: Cycles, faceless: readonly boolean[]): Map<number, number> {
  if (c.outside.size === 1) return new Map([[c.outside.keys().next().value!, -1]]);
  const bounded = c.cycles.flatMap((cycle, i) => faceless[i] ? [] : [[i, cycleBounds(a, cycle)] as const]);
  const index = createBvh(2, bounded);
  const out = new Map<number, number>();
  for (const [piece, outside] of c.outside) {
    const v = leftmost(a, c.cycles[outside]);
    const px = a.xs[v], py = a.ys[v];
    let host = -1;
    index.queryPoint([px, py], (i) => {
      if (c.piece[i] === piece) return;
      if (host !== -1 && (c.area[host] < c.area[i] || (c.area[host] === c.area[i] && host < i))) return;
      if (ringHolds(a, c.cycles[i], px, py)) host = i;
    });
    out.set(piece, host);
  }
  return out;
}

/** A cycle as curve segments: each run of edges along one input segment written as one piece of it. */
function loopOf(a: Kept, flat: Flat, polish: Polish, cycle: readonly number[]): Contour {
  const n = flat.segs.length;
  const parts = cycle.map((h) => {
    const al = a.along[h >> 1][0];
    const [s0, s1] = h & 1 ? [al.s1, al.s0] : [al.s0, al.s1];
    const t0 = flat.t0[al.seg], dt = flat.t1[al.seg] - t0;
    const seg = flat.seg[al.seg], from = a.origin[h], to = a.origin[h ^ 1];
    const ta = polish.t.get(from * n + seg) ?? t0 + s0 * dt, tb = polish.t.get(to * n + seg) ?? t0 + s1 * dt;
    return { seg, ta, tb, from, to };
  });
  const at = (v: number) => polish.at.get(v) ?? { x: a.xs[v], y: a.ys[v] };
  const joins = (p: (typeof parts)[number], q: (typeof parts)[number]) =>
    p.seg === q.seg && p.tb === q.ta && (p.tb > p.ta) === (q.tb > q.ta);
  let start = parts.findIndex((p, i) => !joins(parts[(i - 1 + parts.length) % parts.length], p));
  if (start < 0) start = 0;
  const out: Contour = [];
  for (let i = 0; i < parts.length;) {
    const first = parts[(start + i) % parts.length];
    let last = first;
    for (i++; i < parts.length && joins(last, parts[(start + i) % parts.length]); i++) last = parts[(start + i) % parts.length];
    const src = flat.segs[first.seg];
    const p = at(first.from), q = at(last.to);
    if (src.length === 2) { out.push([p, q]); continue; }
    const forward = last.tb > first.ta;
    const piece = forward ? subSeg(src, first.ta, last.tb, p, q) : subSeg(src, last.tb, first.ta, q, p);
    if (piece) out.push(forward ? piece : piece.reverse());
  }
  return out;
}

/** How finely a contour is flattened by default, as a share of the extent of what it is flattened with. */
const ALONE = 1e-5;

/** `faceOf` for a covered cycle too thin to be a face: no neighbor across its edges, covered or not. */
const SLIVER = -2;

const maskOf = (sources: readonly number[]): bigint => sources.reduce((m, i) => m | (1n << BigInt(i)), 0n);

/**
 * The faces `paths` cut the plane into that some path covers, each one
 * connected region with its holes, and which faces share edges. The
 * arrangement is cut from a flattening within `tolerance` of every curve;
 * each face's boundary is written as pieces of the input curves, their ends
 * where the flattening crosses, moved onto the curves' own crossing where
 * `polishCrossings` can do so safely (`polish`, on by default). Faces come
 * fewest covering inputs first, then by which, then left to right.
 */
export function curveFaces(paths: readonly Path[], tolerance?: number, polish = true): CurveFaceSet {
  const rules = paths.map((p): PathFillRule => (p.kind === 'polygon' ? p.fillRule : 'nonzero'));
  return contourFaces(paths.map((p) => parseContours(p)), rules, paths.map(frameOf), tolerance, polish);
}

/** Throws a `RangeError` unless `tolerance` is absent or a positive finite number. */
export function requireTolerance(tolerance: number | undefined): void {
  if (tolerance !== undefined && !(tolerance > 0 && tolerance < Infinity)) {
    throw new RangeError(`flattenTolerance must be a positive number, not ${tolerance}`);
  }
}

/** {@link curveFaces} on operands already read into contours, each filled by its own rule, their coordinates
 *  measured from `frames` when they were stored, or exact where that names nothing. */
export function contourFaces(
  operands: readonly Contour[][],
  rules: readonly PathFillRule[],
  frames: readonly Point[],
  tolerance?: number,
  polish = true,
): CurveFaceSet {
  const clockwise = operands.map(clockwiseFirst);
  const extent = extentOf(operands.flat()) || 1;
  requireTolerance(tolerance);
  const tol = tolerance ?? extent * ALONE;
  const flat = flatten(operands, frames, tol);
  const { arr, cycles: first } = arrangePlanar(flat.lines);
  const keys = cycleWindings(arr, first, runsOf(arr.along, flat), (winding) => coverKey(winding, rules));
  const kept = bounding(arr, first, keys);
  const c = cyclesOf(kept);
  const faceless = facelessCycles(kept, flat, c);
  const host = hosts(kept, c, faceless);
  const outsides = new Set(c.outside.values());
  const moved = polish ? polishCrossings(kept, flat)
    : { at: new Map(), t: new Map(), stats: { crossings: 0, polished: 0, largestMove: 0, largestShare: 0 } };

  const faceOf = new Int32Array(c.cycles.length).fill(-1);
  const found: { face: CurveFace; mask: bigint; at: [number, number]; cycle: number }[] = [];
  c.cycles.forEach((cycle, i) => {
    const key = kept.key[cycle[0]];
    if (outsides.has(i) || key === '') return;
    if (faceless[i]) { faceOf[i] = SLIVER; return; }
    faceOf[i] = found.length;
    const sources = key.split(',').map(Number);
    const v = leftmost(kept, cycle);
    found.push({ face: { loops: [loopOf(kept, flat, moved, cycle)], sources }, mask: maskOf(sources), at: [kept.xs[v], kept.ys[v]], cycle: i });
  });
  for (const [piece, outside] of c.outside) {
    const h = host.get(piece)!;
    const f = h < 0 ? -1 : faceOf[h];
    faceOf[outside] = f;
    if (f >= 0) found[f].face.loops.push(loopOf(kept, flat, moved, c.cycles[outside]));
  }

  const order = found.map((_, i) => i).sort((i, j) => {
    const a = found[i], b = found[j];
    return a.face.sources.length - b.face.sources.length
      || (a.mask < b.mask ? -1 : a.mask > b.mask ? 1 : 0)
      || a.at[0] - b.at[0] || a.at[1] - b.at[1];
  });
  const rank = new Int32Array(found.length);
  order.forEach((f, r) => { rank[f] = r; });
  return { faces: order.map((f) => found[f].face), neighbors: neighborsOf(kept, c, faceOf, rank), clockwise, polish: moved.stats };
}

/** Each pair of faces sharing edges, and the length they share. */
function neighborsOf(a: Kept, c: Cycles, faceOf: Int32Array, rank: Int32Array): FaceNeighbor[] {
  const shared = new Map<number, FaceNeighbor>();
  const n = rank.length + 1;
  for (let e = 0; 2 * e < a.origin.length; e++) {
    const l = faceOf[c.cycleOf[2 * e]], r = faceOf[c.cycleOf[2 * e + 1]];
    if (l === r || l === SLIVER || r === SLIVER) continue;
    const x = l < 0 ? -1 : rank[l], y = r < 0 ? -1 : rank[r];
    const [lo, hi] = x < y ? [x, y] : [y, x];
    const u = a.origin[2 * e], v = a.origin[2 * e + 1];
    const len = Math.hypot(a.xs[v] - a.xs[u], a.ys[v] - a.ys[u]);
    const k = (lo + 1) * n + hi;
    const entry = shared.get(k);
    if (entry) entry.length += len; else shared.set(k, { a: lo, b: hi, length: len });
  }
  return [...shared.values()].sort((p, q) => p.a - q.a || p.b - q.b);
}
