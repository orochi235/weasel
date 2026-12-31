/**
 * Geometric snapping onto paths: the points on a set of strokes a drawn or
 * dragged point can lock to, and which of them a probe lands on.
 */

import type { Path } from '../path';
import type { Point } from '../paths/cubicMath';
import { bernsteinRoots, evalSeg, nearestOnSeg } from '../booleans/contourSegments';
import { pathCrossings } from '../intersect/pathCrossings';
import { pathSegments, type PathSegment } from '../intersect/pathSegments';
import { perpendicularTsFrom, segmentExtremaT, segmentMidT, tangentTsFrom } from './segmentFeatures';
import { quadrantPoints } from './quadrants';
import { pathToAnchors } from '../paths/anchors';
import { createBvh, type Bvh } from '../bvh/bvh';
import { createPart } from '@weasel-js/registry';

/**
 * What a snap target is.
 *
 * - `anchor` — a path's anchors as authored, a rounded corner's included, and a box's corners.
 * - `center` — a point a caller names as the middle of something: a text or
 *   image box's center, given to {@link createPathSnapIndex} as a target.
 * - `intersection` — where two strokes cross, or one crosses itself.
 * - `tangent` — where a line from the query's origin touches a curve.
 * - `perpendicular` — where a line from the origin meets a stroke square on.
 * - `midpoint` — the middle of a segment by length.
 * - `extremum` — on a curve, where its tangent turns horizontal or vertical.
 * - `quadrant` — where a closed subpath crosses the horizontal and vertical
 *   lines through the center of the box its curves reach: a circle's four compass points.
 * - `nearest` — the closest point on any stroke, when nothing else is in range.
 */
export type PathSnapKind =
  | 'anchor' | 'center' | 'intersection' | 'tangent' | 'perpendicular' | 'midpoint' | 'extremum' | 'quadrant'
  | 'nearest';

/** Every snap kind, in the order a picker lists them. */
export const PATH_SNAP_KINDS: readonly PathSnapKind[] = [
  'anchor', 'center', 'intersection', 'tangent', 'perpendicular', 'midpoint', 'extremum', 'quadrant', 'nearest',
];

/** The kinds whose targets stand whatever the probe. */
export type StaticPathSnapKind = 'anchor' | 'center' | 'intersection' | 'midpoint' | 'extremum' | 'quadrant';
const STATIC_KINDS: readonly StaticPathSnapKind[] = ['anchor', 'center', 'intersection', 'midpoint', 'extremum', 'quadrant'];

/** A target the probe landed on. */
export interface PathSnapHit {
  kind: PathSnapKind;
  x: number;
  y: number;
  /** Distance from the probe, in the query's `radius` units. */
  distance: number;
  /** Indices of the paths that make the target: two for a crossing between
   *  paths, one otherwise. */
  paths: readonly number[];
}

/** A query for {@link findPathSnap}. */
export interface PathSnapQuery {
  /** How far from the probe a target may be, in the paths' units times
   *  `scale`. */
  radius: number;
  /** Per-axis scale from the paths' units to the units `radius` is in — a
   *  view's, to measure the radius in screen pixels under any zoom. Default
   *  `{ x: 1, y: 1 }`. */
  scale?: { x: number; y: number };
  /** Kinds to consider. Absent, all of them. */
  kinds?: Iterable<PathSnapKind>;
  /** Where the line being drawn starts. Tangent and perpendicular targets are
   *  measured from it, and there are none without it. No target on it is
   *  offered, so one there holds back no `nearest`. */
  origin?: Point;
  /** Paths by index that offer no targets — the ones a drag is moving. */
  skip?: (path: number) => boolean;
  /** Whether a path may offer a target at this point, for example under a clip. Every path of a crossing must admit it. */
  admits?: (path: number, x: number, y: number) => boolean;
}

/** A target that stands whatever the probe: an anchor, a center, a crossing,
 *  a midpoint, an extremum or a quadrant point. */
export interface PathSnapTarget {
  readonly kind: StaticPathSnapKind;
  readonly x: number;
  readonly y: number;
  readonly paths: readonly number[];
}

/** A set of paths, prepared for repeated snapping. Static targets are
 *  computed on first use and kept, so neither the paths nor the targets change: one that moves
 *  means a new index. */
export interface PathSnapIndex {
  readonly paths: readonly Path[];
  /** Each path's segments. */
  readonly segments: readonly (readonly PathSegment[])[];
  /** The targets that do not depend on the probe, of one kind. A list returned
   *  never changes, nor do its entries; an index of your own whose targets move
   *  returns a new list. */
  targets(kind: StaticPathSnapKind): readonly PathSnapTarget[];
}

/** Prepare `paths` for {@link findPathSnap}. Build one per set of paths and
 *  reuse it while they stand: the first query for a kind finds every target of it.
 *  `extra` adds targets of the caller's own — the center of a box, a point
 *  with no segment at it — each naming the path it belongs to. They are copied as
 *  they stand, so moving one takes a new index. */
export function createPathSnapIndex(paths: readonly Path[], extra: readonly PathSnapTarget[] = []): PathSnapIndex {
  const segments = paths.map(pathSegments);
  const own = extra.map((t): PathSnapTarget => ({ ...t, paths: t.paths.slice() }));
  const cache = new Map<string, PathSnapTarget[]>();
  const build = (kind: string): PathSnapTarget[] => {
    const out: PathSnapTarget[] = own.filter((t) => t.kind === kind);
    if (kind === 'center') return out;
    if (kind === 'anchor') {
      paths.forEach((p, path) => {
        for (const a of authoredAnchors(p)) out.push({ kind: 'anchor', ...a, paths: [path] });
      });
      return out;
    }
    if (kind === 'intersection') {
      for (const c of pathCrossings(paths)) {
        out.push({ kind: 'intersection', x: c.x, y: c.y, paths: c.a.path === c.b.path ? [c.a.path] : [c.a.path, c.b.path] });
      }
      return out;
    }
    segments.forEach((segs, path) => {
      if (kind === 'quadrant') {
        for (const { x, y } of quadrantPoints(segs)) out.push({ kind: 'quadrant', x, y, paths: [path] });
        return;
      }
      for (const s of segs) {
        const ts = kind === 'midpoint' ? [segmentMidT(s.pts)] : segmentExtremaT(s.pts);
        for (const t of ts) out.push({ kind: kind as StaticPathSnapKind, ...evalSeg(s.pts, t), paths: [path] });
      }
    });
    return out;
  };
  return {
    paths,
    segments,
    targets(kind) {
      let hit = cache.get(kind);
      if (!hit) {
        hit = build(kind);
        cache.set(kind, hit);
      }
      return hit;
    },
  };
}

/** `path`'s anchors as drawn, once each: a rounded corner's own anchor rather than its fillet's ends, and the
 *  point a lone `M` moves to. */
function authoredAnchors(path: Path): Point[] {
  const all = path.kind === 'rect'
    ? [{ x: path.x, y: path.y }, { x: path.x + path.width, y: path.y },
      { x: path.x + path.width, y: path.y + path.height }, { x: path.x, y: path.y + path.height }]
    : pathToAnchors(path).anchors.flat();
  const seen = new Set<string>();
  const out: Point[] = [];
  for (const { x, y } of all) {
    const key = `${x},${y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ x, y });
  }
  return out;
}

/** An index's targets and segments in BVHs, built the first time a probe asks and kept while the lists stand. */
interface Spatial {
  targets: Map<StaticPathSnapKind, { list: readonly PathSnapTarget[]; tree: Bvh<number> }>;
  segments?: { list: PathSnapIndex['segments']; tree: Bvh<number>; at: (readonly [number, number])[] };
}

const spatialOf = createPart<PathSnapIndex, Spatial>(() => ({ targets: new Map() }));

/** `kind`'s targets inside `box`, in the index's order, so a tie keeps the order a scan gives. */
function targetsIn(index: PathSnapIndex, kind: StaticPathSnapKind, box: readonly number[]): PathSnapTarget[] {
  const sp = spatialOf(index);
  const list = index.targets(kind);
  let held = sp.targets.get(kind);
  if (held?.list !== list) {
    const tree = createBvh<number>(2, list.map((t, i) => [i, [t.x, t.y, t.x, t.y]] as const));
    held = { list, tree };
    sp.targets.set(kind, held);
  }
  const out: number[] = [];
  held.tree.queryBox(box, (i) => { out.push(i); });
  return out.sort((a, b) => a - b).map((i) => list[i]!);
}

/** The segments whose boxes meet `box`, as [path, segment] pairs in path then segment order. */
function segmentsIn(index: PathSnapIndex, box: readonly number[]): (readonly [number, number])[] {
  const sp = spatialOf(index);
  const list = index.segments;
  if (sp.segments?.list !== list) {
    const at: (readonly [number, number])[] = [];
    const entries: (readonly [number, readonly number[]])[] = [];
    list.forEach((segs, path) => {
      segs.forEach((seg, k) => {
        entries.push([at.length, [seg.box.x0, seg.box.y0, seg.box.x1, seg.box.y1]]);
        at.push([path, k]);
      });
    });
    sp.segments = { list, tree: createBvh<number>(2, entries), at };
  }
  const { tree, at } = sp.segments;
  const found: number[] = [];
  tree.queryBox(box, (i) => { found.push(i); });
  return found.sort((a, b) => a - b).map((i) => at[i]!);
}

/**
 * The snap target nearest `probe` within `query.radius`, or null when none
 * is in range. Every enabled kind competes on distance, except `nearest`,
 * which answers only when no other target is in range. Screen distances
 * tied to rounding break by world distance, then by list order.
 */
export function findPathSnap(index: PathSnapIndex, probe: Point, query: PathSnapQuery): PathSnapHit | null {
  const hits = findPathSnaps(index, probe, query);
  const least = hits.reduce((min, hit) => Math.min(min, hit.distance), Infinity);
  const slack = 8 * Number.EPSILON * least;
  let best: PathSnapHit | null = null;
  let gap = Infinity;
  for (const hit of hits) {
    if (hit.distance > least + slack) continue;
    const world = Math.hypot(hit.x - probe.x, hit.y - probe.y);
    if (!best || world < gap) {
      best = hit;
      gap = world;
    }
  }
  return best;
}

/**
 * Every snap target within `query.radius` of `probe`, unsorted. `nearest`
 * hits appear only when no other target is in range. Tangent and perpendicular targets
 * closer to the origin than the radius are dropped, so a line cannot snap
 * back onto its own start.
 */
export function findPathSnaps(index: PathSnapIndex, probe: Point, query: PathSnapQuery): PathSnapHit[] {
  const kinds = new Set(query.kinds ?? PATH_SNAP_KINDS);
  const r = query.radius;
  const sx = Math.abs(query.scale?.x ?? 1), sy = Math.abs(query.scale?.y ?? 1);
  const metric = (dx: number, dy: number) => Math.hypot(dx * sx, dy * sy);
  const skip = query.skip ?? (() => false);
  const hits: PathSnapHit[] = [];
  const o = query.origin;
  const admits = query.admits;
  const offer = (kind: PathSnapKind, x: number, y: number, paths: readonly number[]) => {
    // A target on the origin is where the line starts, so it is no target, and it holds no other kind back.
    if (o !== undefined && onPoint(x, o.x) && onPoint(y, o.y)) return;
    const distance = metric(x - probe.x, y - probe.y);
    if (!(distance <= r)) return;
    if (admits) for (const path of paths) if (!admits(path, x, y)) return;
    hits.push({ kind, x, y, distance, paths });
  };

  // An axis scaled to nothing puts every target along it in range.
  const rx = sx > 0 ? r / sx : Infinity, ry = sy > 0 ? r / sy : Infinity;
  const box = [probe.x - rx, probe.y - ry, probe.x + rx, probe.y + ry];
  for (const kind of STATIC_KINDS) {
    if (!kinds.has(kind)) continue;
    for (const t of targetsIn(index, kind, box)) {
      if (!t.paths.some(skip)) offer(kind, t.x, t.y, t.paths);
    }
  }

  const tangents = o !== undefined && (kinds.has('tangent') || kinds.has('perpendicular'));
  if (!tangents && !kinds.has('nearest')) return hits;
  const near = segmentsIn(index, box).filter(([path]) => !skip(path));
  if (o && tangents) {
    for (const [path, k] of near) {
      const s = index.segments[path]![k]!;
      const lists: Array<[PathSnapKind, number[]]> = [];
      if (kinds.has('tangent')) lists.push(['tangent', tangentTsFrom(s.pts, o)]);
      if (kinds.has('perpendicular')) lists.push(['perpendicular', perpendicularTsFrom(s.pts, o)]);
      for (const [kind, ts] of lists) {
        for (const t of ts) {
          const p = evalSeg(s.pts, t);
          if (metric(p.x - o.x, p.y - o.y) >= r) offer(kind, p.x, p.y, [path]);
        }
      }
    }
  }

  if (hits.length > 0 || !kinds.has('nearest')) return hits;
  for (const [path, k] of near) {
    const n = nearestInMetric(index.segments[path]![k]!.pts, probe, sx, sy);
    offer('nearest', n.x, n.y, [path]);
  }
  return hits;
}

/** Whether coordinate `v` is the origin's `at`: within 1e-9, or two ulps of a large one. */
function onPoint(v: number, at: number): boolean {
  return Math.abs(v - at) <= Math.max(1e-9, 2 * Number.EPSILON * Math.abs(at));
}

/** The point of `pts` nearest `probe` under the distance `radius` is measured in: axes scaled by `sx` and `sy`.
 *  Where an axis scaled to nothing leaves many tied, the one of them nearest unscaled. */
function nearestInMetric(pts: Point[], probe: Point, sx: number, sy: number): Point {
  const most = Math.max(sx, sy);
  if (sx === sy || !(most > 0)) return nearestOnSeg(pts, probe);
  const kx = sx / most, ky = sy / most;
  // Squared, an axis this much the smaller is nothing beside the other.
  if (kx * kx === 0) return nearestAlong(pts, probe, 'y');
  if (ky * ky === 0) return nearestAlong(pts, probe, 'x');
  const scaled = pts.map((p) => ({ x: p.x * kx, y: p.y * ky }));
  return evalSeg(pts, nearestOnSeg(scaled, { x: probe.x * kx, y: probe.y * ky }).t);
}

/** The point of `pts` nearest `probe` along one axis alone, the nearest in the plane among those that tie. */
function nearestAlong(pts: Point[], probe: Point, axis: 'x' | 'y'): Point {
  if (pts.every((p) => p[axis] === pts[0]![axis])) return nearestOnSeg(pts, probe);
  const shifted = pts.map((p) => ({ x: p.x - probe.x, y: p.y - probe.y }));
  const off = shifted.map((p) => p[axis]);
  const slack = 8 * Number.EPSILON * Math.max(...off.map(Math.abs));
  const candidates = [0, 1, ...segmentExtremaT(shifted), ...bernsteinRoots(off)]
    .map((t) => evalSeg(shifted, t));
  const least = Math.min(...candidates.map((p) => Math.abs(p[axis])));
  let best = candidates[0]!;
  let gap = Infinity;
  for (const p of candidates) {
    if (Math.abs(p[axis]) > least + slack) continue;
    const world = Math.hypot(p.x, p.y);
    if (world < gap) {
      best = p;
      gap = world;
    }
  }
  return { x: probe.x + best.x, y: probe.y + best.y };
}
