/**
 * Where constraint marks go: along the stroke of the segment they mark, or
 * round the anchor. Each place handed out is kept, so no two marks on one
 * segment or anchor take the same.
 */

import { flattenCubicWithArcLen, type AnchorPair, type ConstraintPoint, type Point } from '@weasel-js/geom';

/** How far a mark sits off its segment or anchor. */
const OFFSET = 12;
/** How far along its segment each later mark on one segment sits from the one before. */
const SEGMENT_STEP = 20;
/** How much further in each row of marks sits, once a segment or an anchor has no room left in the one before. */
const ROW_STEP = 16;
/** How far apart ticks on one stroke sit once the segment has no room for them a `SEGMENT_STEP` apart. */
const TICKS_STEP = 8;
/** How far a curve's flattened stroke may sit from it, in screen pixels. */
const FLATTEN_PX = 0.25;

/** Whether a screen point lies inside the shape's fill. */
export type InsideTest = (p: Point) => boolean;

/** What the marks' path tells beyond where its anchors are. */
export interface MarkedShape {
  /** Tests a screen point against the shape's fill; absent, as for an open path, marks go by the anchors' centroid. */
  contains?: InsideTest;
  /** The segment joining two anchors, in the order the path runs it, or null for a pair none joins. Absent, none does. */
  segment?(a: number, b: number): AnchorPair | null;
}

/** A place beside a segment: the point `m` on its stroke, the stroke's direction there, the normal inward, and the
 *  point `o` off the stroke along it. */
export interface SegmentPlace { m: Point; u: Point; n: Point; o: Point }
/** A place by an anchor: the point the mark stands off, and the way it stands. */
export interface AnchorPlace { p: Point; d: Point }

export interface MarkPlaces {
  /** The next free place on segment `s` for a mark reaching `half` along it to each side; `ticks` cross the stroke itself. */
  onSegment(s: AnchorPair, half: number, ticks: boolean): SegmentPlace;
  /** The next free place round `anchor`. */
  atAnchor(anchor: number): AnchorPlace;
}

export const at = (p: Point, d: Point, k: number): Point => ({ x: p.x + d.x * k, y: p.y + d.y * k });

/** `points` as `toScreen` puts them, handles included. */
export function pointsOnScreen(points: readonly ConstraintPoint[], toScreen: (p: Point) => Point): ConstraintPoint[] {
  return points.map((p) => ({
    ...toScreen(p),
    ...(p.inHandle ? { inHandle: toScreen(p.inHandle) } : {}),
    ...(p.outHandle ? { outHandle: toScreen(p.outHandle) } : {}),
  }));
}

function centroidOf(points: readonly Point[]): Point {
  const n = points.length || 1;
  return { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
}

/** The unit vector from `p` toward `to`, or `fallback` when they meet. */
function toward(p: Point, to: Point, fallback: Point): Point {
  const len = Math.hypot(to.x - p.x, to.y - p.y);
  return len > 1e-9 ? { x: (to.x - p.x) / len, y: (to.y - p.y) / len } : fallback;
}

/** The places taken on segments and anchors, which several calls of {@link createMarkPlaces} can share so marks
 *  drawn in one pass for different numberings of the same anchors still each take a place of their own. */
export interface MarkOccupancy {
  /** Each segment's taken places, by the key its stroke is named by. Ticks squeezed closer than a `SEGMENT_STEP`
   *  are in no row. */
  readonly segments: Map<string, { d: number; row: number | null; ticks: boolean }[]>;
  /** Each anchor's taken places round it, by its key. */
  readonly anchors: Map<string, Set<number>>;
}

/** A fresh {@link MarkOccupancy}, nothing taken. Make one per draw, never across frames or views. */
export function createMarkOccupancy(): MarkOccupancy {
  return { segments: new Map(), anchors: new Map() };
}

/** Places shared with other calls: the store, and what names anchor `i` of these points in it. */
export interface SharedMarkPlaces {
  occupancy: MarkOccupancy;
  keyOf(anchor: number): string;
}

/** A segment's stroke, from its lower-numbered anchor to its other. */
interface Stroke {
  /** Names the segment, apart from any other between the same anchors. */
  key: string;
  length: number;
  /** The point `d` along from the stroke's middle, and its direction there. */
  along(d: number): { m: Point; u: Point };
}

function polyline(points: readonly Point[], ends: readonly number[], key: string): Stroke {
  const length = ends[ends.length - 1];
  const pointAt = (s: number): Point => {
    const found = ends.findIndex((end) => end >= s);
    const i = found < 0 ? ends.length - 1 : found;
    return at(points[i], toward(points[i], points[i + 1], { x: 1, y: 0 }), s - (i === 0 ? 0 : ends[i - 1]));
  };
  return {
    key,
    length,
    along(d) {
      const s = length / 2 + d;
      // Read across a pixel to each side, so a flattened curve does not turn all at once at a joint.
      return { m: pointAt(s), u: toward(pointAt(s - 1), pointAt(s + 1), { x: 1, y: 0 }) };
    },
  };
}

function strokeOf(points: readonly ConstraintPoint[], [i, j]: AnchorPair, shape: MarkedShape, keyOf: (k: number) => string): Stroke {
  const [a, b] = [Math.min(i, j), Math.max(i, j)];
  const curved = [a, b].some((k) => points[k].inHandle || points[k].outHandle);
  const run = curved ? shape.segment?.(i, j) : null;
  if (!run) return polyline([points[a], points[b]], [Math.hypot(points[b].x - points[a].x, points[b].y - points[a].y)], `${keyOf(a)}:${keyOf(b)}`);
  const [p, q] = run.map((k) => points[k]);
  const cubic = [p, p.outHandle ?? p, q.inHandle ?? q, q];
  const [c0, c1, c2, c3] = run[0] > run[1] ? cubic.reverse() : cubic;
  const [flat, ends]: [number[], number[]] = [[], []];
  flattenCubicWithArcLen(c0.x, c0.y, c1.x, c1.y, c2.x, c2.y, c3.x, c3.y, FLATTEN_PX, flat, ends);
  return polyline([c0, ...ends.map((_, k) => ({ x: flat[2 * k], y: flat[2 * k + 1] }))], ends, run.map(keyOf).join('>'));
}

/** Distances from a segment's middle, nearest first and to each side in turn, that leave `half` to spare within `length`. */
function* steps(length: number, half: number, step: number): Generator<number> {
  yield 0;
  for (let k = step; k + half <= length / 2; k += step) {
    yield k;
    yield -k;
  }
}

/** A place taken on a segment. */
type Taken = MarkOccupancy['segments'] extends Map<string, (infer T)[]> ? T : never;

function takeOnSegment(taken: Taken[], length: number, half: number, ticks: boolean): { d: number; row: number } {
  // Ticks are only ever on the stroke, so they have no further row to go to.
  for (let row = 0; row === 0 || !ticks; row++) {
    for (const d of steps(length, half, SEGMENT_STEP)) {
      if (taken.some((t) => t.row === row && t.d === d)) continue;
      taken.push({ d, row, ticks });
      return { d, row };
    }
  }
  let d = 0;
  for (const free of steps(length, half, TICKS_STEP)) {
    if (taken.some((t) => t.ticks && Math.abs(t.d - free) < TICKS_STEP)) continue;
    d = free;
    break;
  }
  taken.push({ d, row: null, ticks });
  return { d, row: 0 };
}

/** `d` turned `quarters` quarter turns. */
function turned(d: Point, quarters: number): Point {
  const cos = Math.cos(quarters * Math.PI / 2);
  const sin = Math.sin(quarters * Math.PI / 2);
  return { x: d.x * cos - d.y * sin, y: d.x * sin + d.y * cos };
}

function takeAtAnchor(taken: Set<number>, p: Point, inmost: Point, contains: InsideTest | undefined): AnchorPlace {
  const row = Math.floor(taken.size / 4);
  // The first goes toward the middle of the shape, or straight away from it where only that is inside.
  const quarters = taken.size === 0 ? [0, 2] : [0, 1, 2, 3];
  const free = quarters.filter((q) => !taken.has(row * 4 + q));
  const reach = OFFSET + row * ROW_STEP;
  const q = free.find((k) => contains?.(at(p, turned(inmost, k), reach))) ?? free[0];
  taken.add(row * 4 + q);
  const d = turned(inmost, q);
  return { p: at(p, d, row * ROW_STEP), d };
}

const entry = <K, V>(map: Map<K, V>, key: K, make: () => V): V => {
  const had = map.get(key);
  if (had !== undefined) return had;
  const made = make();
  map.set(key, made);
  return made;
};

/** The places marks take on the segments and anchors of `points`: none given out yet, or, given `shared`, those its
 *  store holds, an anchor named in it by `shared.keyOf`. */
export function createMarkPlaces(points: readonly ConstraintPoint[], shape: MarkedShape, shared?: SharedMarkPlaces): MarkPlaces {
  const { contains } = shape;
  const centroid = centroidOf(points);
  const { segments, anchors } = shared?.occupancy ?? createMarkOccupancy();
  const keyOf = shared ? (k: number) => shared.keyOf(k) : String;
  return {
    onSegment(s, half, ticks) {
      const stroke = strokeOf(points, s, shape, keyOf);
      const { d, row } = takeOnSegment(entry(segments, stroke.key, () => []), stroke.length, half, ticks);
      const { m, u } = stroke.along(d);
      const left = { x: -u.y, y: u.x };
      const right = { x: u.y, y: -u.x };
      const [n, back] = left.x * (centroid.x - m.x) + left.y * (centroid.y - m.y) < 0 ? [right, left] : [left, right];
      const inward = contains && !contains(at(m, n, OFFSET)) && contains(at(m, back, OFFSET)) ? back : n;
      return { m, u, n: inward, o: at(m, inward, OFFSET + row * ROW_STEP) };
    },
    atAnchor(anchor) {
      const p = points[anchor];
      return takeAtAnchor(entry(anchors, keyOf(anchor), () => new Set()), p, toward(p, centroid, { x: 0, y: 1 }), contains);
    },
  };
}
