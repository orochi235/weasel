/**
 * The planar arrangement of line segments: every segment split where it meets
 * another, coincident points merged, and the result stored as half-edges
 * linked around the faces they bound.
 */

import { COMPUTED, type Spread } from './rounding';

/**
 * Half-edge `h` runs from `origin[h]` to `origin[h ^ 1]`, so `h ^ 1` is its
 * twin; `next[h]` continues around the face on `h`'s left. `along[h >> 1]`
 * lists the pieces of input segments lying along that edge.
 */
export interface Arrangement {
  xs: number[];
  ys: number[];
  origin: number[];
  next: number[];
  along: Along[][];
}

/** A piece of input segment `seg` along an edge: its parameter on the segment at the edge's start and end. */
export interface Along {
  seg: number;
  s0: number;
  s1: number;
}

/** A line segment to arrange, from `(ax, ay)` to `(bx, by)`. */
export interface LineSeg {
  ax: number; ay: number; bx: number; by: number;
  /** How far computing its ends can have moved them. Default what evaluating its own coordinates can lose. */
  noise?: Spread;
}

/** How far computing `l`'s ends can have moved them. */
export const noiseOf = (l: LineSeg): Spread =>
  l.noise ?? { x: COMPUTED * Math.max(Math.abs(l.ax), Math.abs(l.bx)), y: COMPUTED * Math.max(Math.abs(l.ay), Math.abs(l.by)) };

/** A point a segment is cut at, and how far off rounding can have put it. */
interface Cut { t: number; x: number; y: number; reachX: number; reachY: number }

interface Seg extends LineSeg {
  noise: Spread;
  minX: number; maxX: number; minY: number; maxY: number;
  cuts: Cut[];
}

/** A crossing at a shallow angle is known no better than this share of the longer segment's length. */
const SHALLOW = 1e-9;

/** Merges points no farther apart (per axis) than either's reach into one vertex, at the first one's place. */
class VertexPool {
  readonly xs: number[] = [];
  readonly ys: number[] = [];
  private readonly reachX: number[] = [];
  private readonly reachY: number[] = [];
  private readonly cells = new Map<string, number[]>();
  private readonly cellX: number;
  private readonly cellY: number;
  /** `widest` bounds the reach on each axis. */
  constructor(private readonly widest: Spread) {
    this.cellX = widest.x * 2 || 1;
    this.cellY = widest.y * 2 || 1;
  }

  id(x: number, y: number, reachX: number, reachY: number): number {
    const { cellX, cellY, widest } = this;
    const x1 = Math.floor((x + widest.x) / cellX), y1 = Math.floor((y + widest.y) / cellY);
    for (let cx = Math.floor((x - widest.x) / cellX); cx <= x1; cx++) {
      for (let cy = Math.floor((y - widest.y) / cellY); cy <= y1; cy++) {
        for (const v of this.cells.get(`${cx},${cy}`) ?? []) {
          if (Math.abs(this.xs[v]! - x) <= Math.max(reachX, this.reachX[v]!)
            && Math.abs(this.ys[v]! - y) <= Math.max(reachY, this.reachY[v]!)) return v;
        }
      }
    }
    const v = this.xs.length;
    this.xs.push(x);
    this.ys.push(y);
    this.reachX.push(reachX);
    this.reachY.push(reachY);
    const key = `${Math.floor(x / cellX)},${Math.floor(y / cellY)}`;
    const bucket = this.cells.get(key);
    if (bucket) bucket.push(v);
    else this.cells.set(key, [v]);
    return v;
  }
}

/** Cuts `seg` at `(px, py)` when that point lies on it, short of its ends. */
function cutAtPoint(seg: Seg, px: number, py: number, epsX: number, epsY: number): void {
  const rx = seg.bx - seg.ax, ry = seg.by - seg.ay;
  const len2 = rx * rx + ry * ry;
  const t = ((px - seg.ax) * rx + (py - seg.ay) * ry) / len2;
  if (t <= 0 || t >= 1) return;
  const ex = seg.ax + t * rx - px, ey = seg.ay + t * ry - py;
  if (ex * ex + ey * ey <= Math.abs(ex) * epsX + Math.abs(ey) * epsY) {
    seg.cuts.push({ t, x: px, y: py, reachX: epsX, reachY: epsY });
  }
}

function cutPair(s: Seg, o: Seg): void {
  const epsX = Math.max(s.noise.x, o.noise.x), epsY = Math.max(s.noise.y, o.noise.y);
  const rx = s.bx - s.ax, ry = s.by - s.ay;
  const sx = o.bx - o.ax, sy = o.by - o.ay;
  const left = rx * sy, right = ry * sx;
  const d = left - right;
  const lenR = Math.hypot(rx, ry), lenS = Math.hypot(sx, sy);
  if (Math.abs(d) > COMPUTED * (Math.abs(left) + Math.abs(right))) {
    const qx = o.ax - s.ax, qy = o.ay - s.ay;
    const t = (qx * sy - qy * sx) / d;
    const u = (qx * ry - qy * rx) / d;
    const tolT = (Math.abs(rx) * epsX + Math.abs(ry) * epsY) / (lenR * lenR);
    const tolU = (Math.abs(sx) * epsX + Math.abs(sy) * epsY) / (lenS * lenS);
    if (t > -tolT && t < 1 + tolT && u > -tolU && u < 1 + tolU) {
      const tc = Math.min(1, Math.max(0, t));
      const x = s.ax + tc * rx, y = s.ay + tc * ry;
      // Rounding slides a crossing along its lines the farther the shallower they meet.
      const slideR = Math.min((Math.abs(sx) * epsY + Math.abs(sy) * epsX) / Math.abs(d), SHALLOW);
      const slideS = Math.min((Math.abs(rx) * epsY + Math.abs(ry) * epsX) / Math.abs(d), SHALLOW);
      const reachX = Math.max(epsX, Math.abs(rx) * slideR, Math.abs(sx) * slideS);
      const reachY = Math.max(epsY, Math.abs(ry) * slideR, Math.abs(sy) * slideS);
      s.cuts.push({ t: tc, x, y, reachX, reachY });
      o.cuts.push({ t: Math.min(1, Math.max(0, u)), x, y, reachX, reachY });
    }
  }
  // Ends lying on the other segment: T-junctions and collinear overlaps.
  cutAtPoint(s, o.ax, o.ay, epsX, epsY);
  cutAtPoint(s, o.bx, o.by, epsX, epsY);
  cutAtPoint(o, s.ax, s.ay, epsX, epsY);
  cutAtPoint(o, s.bx, s.by, epsX, epsY);
}

function cutAll(segs: Seg[], widestX: number): void {
  const order = segs.map((_, i) => i).sort((i, j) => segs[i]!.minX - segs[j]!.minX);
  for (let a = 0; a < order.length; a++) {
    const s = segs[order[a]!]!;
    for (let b = a + 1; b < order.length; b++) {
      const o = segs[order[b]!]!;
      if (o.minX > s.maxX + widestX) break;
      const epsX = Math.max(s.noise.x, o.noise.x), epsY = Math.max(s.noise.y, o.noise.y);
      if (o.minX > s.maxX + epsX || o.minY > s.maxY + epsY || o.maxY < s.minY - epsY) continue;
      cutPair(s, o);
    }
  }
}

export function linkFaces(xs: readonly number[], ys: readonly number[], origin: readonly number[]): number[] {
  const out: number[][] = xs.map(() => []);
  const angle: number[] = [];
  for (let h = 0; h < origin.length; h++) {
    const u = origin[h]!, v = origin[h ^ 1]!;
    out[u]!.push(h);
    angle[h] = Math.atan2(ys[v]! - ys[u]!, xs[v]! - xs[u]!);
  }
  const slot: number[] = [];
  for (const list of out) {
    list.sort((a, b) => angle[a]! - angle[b]!);
    list.forEach((h, k) => { slot[h] = k; });
  }
  // Leaving the head of `h`, the face on its left continues along the
  // outgoing edge just clockwise of the way back.
  return origin.map((_, h) => {
    const list = out[origin[h ^ 1]!]!;
    return list[(slot[h ^ 1]! - 1 + list.length) % list.length]!;
  });
}

/**
 * The arrangement of `lines`. Points are one vertex only as near as rounding
 * where they are computed can have parted them, so a small piece keeps its
 * shape however long or far off the others are.
 */
export function arrangeLines(lines: readonly LineSeg[]): Arrangement {
  let noisiestX = 0, noisiestY = 0, longestX = 0, longestY = 0;
  /** Where each line sits in `segs`; one of no length has no place there. */
  const segs: Seg[] = [], lineOf: number[] = [];
  lines.forEach((l, i) => {
    if (l.ax === l.bx && l.ay === l.by) return;
    const noise = noiseOf(l);
    noisiestX = Math.max(noisiestX, noise.x); noisiestY = Math.max(noisiestY, noise.y);
    longestX = Math.max(longestX, Math.abs(l.bx - l.ax)); longestY = Math.max(longestY, Math.abs(l.by - l.ay));
    lineOf.push(i);
    segs.push({
      ax: l.ax, ay: l.ay, bx: l.bx, by: l.by, noise,
      minX: Math.min(l.ax, l.bx), maxX: Math.max(l.ax, l.bx),
      minY: Math.min(l.ay, l.by), maxY: Math.max(l.ay, l.by),
      cuts: [],
    });
  });
  cutAll(segs, noisiestX);

  const pool = new VertexPool({ x: Math.max(noisiestX, SHALLOW * longestX), y: Math.max(noisiestY, SHALLOW * longestY) });
  // Every end first, so a crossing beside one takes its exact place.
  const ends = segs.map((s) => [pool.id(s.ax, s.ay, s.noise.x, s.noise.y), pool.id(s.bx, s.by, s.noise.x, s.noise.y)] as const);
  const edges = new Map<string, number>();
  const origin: number[] = [];
  const along: Along[][] = [];
  segs.forEach((seg, k) => {
    seg.cuts.sort((a, b) => a.t - b.t);
    let prev = ends[k]![0];
    let prevT = 0;
    const reachPoint = (id: number, t: number) => {
      if (id === prev) return;
      const forward = prev < id;
      const key = forward ? `${prev},${id}` : `${id},${prev}`;
      let e = edges.get(key);
      if (e === undefined) {
        e = along.length;
        edges.set(key, e);
        origin.push(Math.min(prev, id), Math.max(prev, id));
        along.push([]);
      }
      along[e]!.push(forward ? { seg: lineOf[k]!, s0: prevT, s1: t } : { seg: lineOf[k]!, s0: t, s1: prevT });
      prev = id;
      prevT = t;
    };
    for (const c of seg.cuts) reachPoint(pool.id(c.x, c.y, c.reachX, c.reachY), c.t);
    reachPoint(ends[k]![1], 1);
  });
  return { xs: pool.xs, ys: pool.ys, origin, next: linkFaces(pool.xs, pool.ys, origin), along };
}
