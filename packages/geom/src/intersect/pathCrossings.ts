/** Where paths cross one another and themselves. */

import type { Path } from '../path';
import { segmentCrossings, segmentSelfCrossing } from './segmentIntersections';
import { boxesNear, pathSegments, type PathSegment } from './pathSegments';
import { createBvh } from '../bvh/bvh';

/** A place on a path's stroke: which segment, and how far along it. */
export interface PathStop {
  /** Index of the path in the list it came from. */
  path: number;
  /** Index of its subpath among all the path's subpaths, as `splitSubpaths` counts them. */
  sub: number;
  /** Segment index within the subpath. */
  index: number;
  /** Parameter on that segment, in [0, 1]. */
  t: number;
}

/** A point where two strokes cross or touch, and where it falls on each. */
export interface PathCrossing {
  x: number;
  y: number;
  a: PathStop;
  b: PathStop;
}

/** Parameters closer than this along one segment are one place on it. */
export const SAME_STOP = 1e-9;

/** Where parameter `t` of `seg` falls on its subpath, with a segment's end written as the next one's start, so a
 *  joint has one name. */
export function placeOnSubpath(seg: PathSegment, t: number): { index: number; t: number } {
  const next = seg.index + 1 < seg.count ? seg.index + 1 : seg.closed ? 0 : -1;
  return t > 1 - SAME_STOP && next >= 0 ? { index: next, t: 0 } : { index: seg.index, t };
}

const sameStop = (a: PathStop, b: PathStop): boolean =>
  a.path === b.path && a.sub === b.sub && a.index === b.index && Math.abs(a.t - b.t) < SAME_STOP;

/** Which crossings {@link pathCrossings} reports. */
export interface PathCrossingsOptions {
  /** False leaves out where a path crosses itself. Default true. */
  self?: boolean;
  /** Only the crossings involving `paths[of]`. */
  of?: number;
}

/** One segment of the list {@link pathCrossings} was given. */
interface Entry {
  path: number;
  seg: PathSegment;
}

/** Below this many segments asking, reading every box costs less than building a tree of them. */
const SCAN_MAX = 64;

/** The entries whose boxes meet a segment's own, by index in `all` and in no set order, for `asking` such questions. */
export function nearFinder(all: readonly { seg: { box: PathSegment['box'] } }[], asking: number): (box: PathSegment['box'], hit: (id: number) => void) => void {
  if (asking <= SCAN_MAX) {
    return (box, hit) => { for (let id = 0; id < all.length; id++) if (boxesNear(box, all[id]!.seg.box)) hit(id); };
  }
  const tree = createBvh<number>(2, all.map(({ seg: { box: b } }, id) => [id, [b.x0, b.y0, b.x1, b.y1]] as const));
  return (b, hit) => { tree.queryBox([b.x0, b.y0, b.x1, b.y1], hit); };
}

/** Crossings by the two places they join: takes one, given by index in `all`, only the first time it is reported. */
function createCrossingSet(all: readonly Entry[]): (a: number, ta: number, b: number, tb: number) => boolean {
  const buckets = new Map<number, [PathStop, PathStop][]>();
  const stopOf = ({ path, seg }: Entry, t: number): PathStop => ({ path, sub: seg.sub, ...placeOnSubpath(seg, t) });
  return (a, ta, b, tb) => {
    const ca = stopOf(all[a]!, ta), cb = stopOf(all[b]!, tb);
    // A joint of a path with itself is no crossing.
    if (sameStop(ca, cb)) return false;
    // A subpath's segments sit together, so a place's own number is its segment's index in `all`.
    const ia = a - all[a]!.seg.index + ca.index, ib = b - all[b]!.seg.index + cb.index;
    const key = Math.min(ia, ib) * all.length + Math.max(ia, ib);
    const bucket = buckets.get(key);
    if (bucket?.some(([u, v]) => (sameStop(u, ca) && sameStop(v, cb)) || (sameStop(u, cb) && sameStop(v, ca)))) return false;
    if (bucket) bucket.push([ca, cb]);
    else buckets.set(key, [[ca, cb]]);
    return true;
  };
}

/**
 * Every crossing among `paths`: between each pair, and of a path with itself,
 * leaving out the joint where one segment meets the next. Points where strokes
 * merely touch count too. They come in the order of the two paths, then of the
 * two segments.
 */
export function pathCrossings(paths: readonly Path[], opts: PathCrossingsOptions = {}): PathCrossing[] {
  const all: Entry[] = paths.flatMap((p, path) => pathSegments(p).map((seg) => ({ path, seg })));
  const { of } = opts;
  const asking = of === undefined ? all.length : all.filter((e) => e.path === of).length;
  const eachNear = nearFinder(all, asking);
  const fresh = createCrossingSet(all);
  const out: PathCrossing[] = [];
  const add = (m: number, ta: number, n: number, tb: number, x: number, y: number) => {
    if (!fresh(m, ta, n, tb)) return;
    const a = all[m]!, b = all[n]!;
    out.push({
      x, y,
      a: { path: a.path, sub: a.seg.sub, index: a.seg.index, t: ta },
      b: { path: b.path, sub: b.seg.sub, index: b.seg.index, t: tb },
    });
  };
  let pairs: [number, number][] = [];
  const flush = () => {
    pairs.sort(([a, b], [c, d]) => all[a]!.path - all[c]!.path || all[b]!.path - all[d]!.path || a - c || b - d);
    for (const [m, n] of pairs) {
      const a = all[m]!, b = all[n]!;
      if (m === n) {
        const own = segmentSelfCrossing(a.seg.pts);
        if (own) add(m, own.ta, m, own.tb, own.x, own.y);
      } else for (const h of segmentCrossings(a.seg.pts, b.seg.pts)) add(m, h.ta, n, h.tb, h.x, h.y);
    }
    pairs = [];
  };
  for (const [id, { path, seg }] of all.entries()) {
    if (of !== undefined && path !== of) continue;
    eachNear(seg.box, (other) => {
      const to = all[other]!.path;
      if (to === path && opts.self === false) return;
      // A pair both of whose segments ask is taken from the first of them.
      if (other >= id) pairs.push([id, other]);
      else if (of !== undefined && to !== of) pairs.push([other, id]);
    });
    if (of === undefined && all[id + 1]?.path !== path) flush();
  }
  flush();
  return out;
}

/** Where `path`'s stroke is crossed, by `cutters` and by itself, as stops on
 *  `path` (each with `path: 0`) — the cuts a trim chooses between. */
export function crossingStops(path: Path, cutters: readonly Path[]): PathStop[] {
  const stops: PathStop[] = [];
  for (const c of pathCrossings([path, ...cutters], { of: 0 })) {
    if (c.a.path === 0) stops.push(c.a);
    if (c.b.path === 0) stops.push(c.b);
  }
  return stops;
}
