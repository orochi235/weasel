/**
 * Path hit-testing: path-vs-point (filled region and stroke distance),
 * path-vs-rect, and path-vs-polygon in both directions.
 *
 * A `rect` path short-circuits to AABB arithmetic. A `polygon` path is its
 * filled region: beziers are flattened, `fillRule` is honored (default
 * `nonzero`), and every closed subpath counts — the hole of a donut is not
 * part of the shape under `evenodd`. An open subpath counts as closed where a
 * fill closes it and encloses nothing where one does not: see
 * `fillsOpenSubpaths`. Every test counts boundaries in, a path's outline and
 * a query's edges alike, as a rect path's arithmetic does, so a rect path and
 * the same square as a polygon answer the same.
 */

import { pointSegmentDistance2 } from './points2';
import { rectBetween, rectsIntersect, type Rect, rectContainsPoint } from './box';
import type { Path, PolygonPath } from './path';
import type { CurveSpan } from './along/curvePosition';
import { closedSubpaths, flatSubpaths, regionSubpaths, type FlatSubpaths } from './pathSubpaths';
import { DEFAULT_FLATTEN_TOLERANCE } from './flatten';
import { someSegment, type SegmentVisit } from './outlineSegments';
import type { Affine } from './affine';
import type { Point } from './paths/cubicMath';
import { capsuleWithinPx, isSimilarity, stretchOf, type Linear2 } from './screenBand';
import { lerp } from './scalar';
import { type HitRegion, compoundRegion, polygonRegion, rectRegion, segmentEnters, segmentLeaves, segmentMeets } from './hitRegion';
import { fillRings, fillComponents, resolveFlatFill } from './resolvedFill';


/** Options for the path hit-tests. */
export interface PathHitTestOptions {
  /** Bezier flattening tolerance in world units. Default 0.5. */
  flattenTolerance?: number;
}

/** Options for {@link polygonIntersectsPath}. */
export interface PolygonIntersectsPathOptions extends PathHitTestOptions {
  /** False when nothing paints the path's interior: only its outline can meet
   *  the polygon, and a polygon lying wholly inside meets nothing. Default true. */
  filled?: boolean;
}

/** Options for {@link polygonContainsPath}. */
export interface PolygonContainsPathOptions extends PathHitTestOptions {
  /** False when nothing paints the path's interior: an open subpath is then
   *  only its drawn line, and the edge a fill would close it with need not lie
   *  inside the polygon. Default true. */
  filled?: boolean;
}

/** Options for {@link strokeHitTest}. */
export interface StrokeHitTestOptions {
  /** Bezier flattening tolerance in world units. Default 0.5. */
  flattenTolerance?: number;
  /** Extra reach past the band measured in screen pixels rather than world
   *  units: `px` pixels, after `transform` carries the path's frame to the
   *  screen (only its linear part matters). A pointer's forgiveness is a
   *  screen distance, and under a non-uniform or rotated-then-squished
   *  transform no world distance equals it. */
  slop?: { px: number; transform: Affine };
  /** Only the stretch of the outline between these curve positions counts,
   *  as `pathLengthTable` numbers them: a visible window of a trimmed stroke,
   *  cut at the same points whatever `flattenTolerance` flattens the outline at. */
  span?: CurveSpan;
}

// ─── Point vs path ──────────────────────────────────────────────────────────

/** Whether (x, y) lies within the filled region of `path`, its outline included. Rect short-circuits to AABB; polygons run ray-cast / winding per `fillRule`. */
export function pathContainsPoint(
  path: Path,
  x: number,
  y: number,
  opts: PathHitTestOptions = {},
): boolean {
  if (path.kind === 'rect') {
    return rectContainsPoint(path, x, y);
  }
  let winding = 0;
  let rays: { angle: number; change: number }[] | undefined;
  for (const sub of closedSubpaths(path, opts)) {
    const n = sub.length;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n;
      const ay = sub[i + 1], by = sub[j + 1];
      if ((y < ay && y < by) || (y > ay && y > by)) continue;
      const ax = sub[i], bx = sub[j];
      if ((bx - ax) * (y - ay) === (by - ay) * (x - ax) && (x - ax) * (x - bx) <= 0) {
        rays ??= [];
        addWindingRay(rays, bx - x, by - y, 1);
        addWindingRay(rays, ax - x, ay - y, -1);
        continue;
      }
      if ((ay > y) === (by > y)) continue;
      if (x >= lerp(ax, bx, (y - ay) / (by - ay))) continue;
      winding += ay <= y ? 1 : -1;
    }
  }
  const filled = (w: number): boolean => path.fillRule === 'evenodd' ? (w & 1) === 1 : w !== 0;
  if (filled(winding)) return true;
  if (!rays) return false;
  // The half-open ray cast starts just above the positive x-axis.
  rays.sort((a, b) => a.angle - b.angle);
  for (let i = 0; i < rays.length;) {
    const angle = rays[i].angle;
    do winding += rays[i++].change;
    while (i < rays.length && rays[i].angle === angle);
    if (filled(winding)) return true;
  }
  return false;
}

function addWindingRay(rays: { angle: number; change: number }[], x: number, y: number, change: number): void {
  if (x === 0 && y === 0) return;
  const angle = Math.atan2(y, x);
  rays.push({ angle: angle > 0 ? angle : angle + 2 * Math.PI, change });
}

/**
 * Stroke-distance hit-test. True when (x, y) lies within `threshold` world
 * units of the path's outline — when a stroke of total width `2 * threshold`
 * drawn along the path would cover the point. Works for open and closed
 * subpaths alike; OR it with {@link pathContainsPoint} for fill-plus-stroke picking.
 * Every flattened segment is treated as a capsule of radius `threshold`.
 */
export function strokeHitTest(
  path: Path,
  x: number,
  y: number,
  threshold: number,
  opts: StrokeHitTestOptions = {},
): boolean {
  const slop = opts.slop;
  if (slop && slop.px > 0) {
    const [a, b, c, d] = slop.transform;
    const m: Linear2 = { a, b, c, d };
    const st = stretchOf(m);
    // A view collapsed to a point shows nothing to hit, and a pixel there is no world length.
    if (st.s1 === 0) return false;
    const flattenTolerance = opts.flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE / Math.max(1, st.s1);
    const walkOpts = { flattenTolerance, span: opts.span };
    if (isSimilarity(st)) {
      return strokeHitTest(path, x, y, threshold + slop.px / st.s1, walkOpts);
    }
    const sx = a * x + c * y, sy = b * x + d * y;
    return walk(path, walkOpts, (ax, ay, bx, by) =>
      capsuleWithinPx(sx, sy, ax, ay, bx, by, threshold, slop.px, m, st));
  }
  const t2 = threshold * threshold;
  return walk(path, opts, (ax, ay, bx, by) =>
    pointSegmentDistance2(x, y, ax, ay, bx, by) <= t2);
}

function walk(path: Path, opts: StrokeHitTestOptions, visit: SegmentVisit): boolean {
  return someSegment(path, opts.flattenTolerance, opts.span, visit);
}

// ─── Region vs path ─────────────────────────────────────────────────────────

type Runs = readonly (readonly number[])[];

/** Run `visit` over every edge of `runs` until it answers true; `closed` adds each run's edge back to its first vertex. */
function anyEdge(runs: Runs, closed: boolean, visit: SegmentVisit): boolean {
  for (const sub of runs) {
    const n = sub.length;
    const last = closed ? n : n - 2;
    for (let i = 0; i < last; i += 2) {
      const j = (i + 2) % n;
      if (visit(sub[i], sub[i + 1], sub[j], sub[j + 1])) return true;
    }
  }
  return false;
}

const rectRing = (r: Rect): Runs => rectRegion(r).boundaries;

function regionContains(outer: HitRegion, inner: HitRegion): boolean {
  const innerEdges = inner.boundaries;
  if (anyEdge(innerEdges, true, (ax, ay, bx, by) => segmentLeaves(outer, ax, ay, bx, by))) return false;
  const probe = inner.interiorPoint();
  if (!probe) return true;
  return outer.inside(probe.x, probe.y) &&
    !anyEdge(outer.boundaries, true, (ax, ay, bx, by) => segmentEnters(inner, ax, ay, bx, by));
}

/** Whether the query lies wholly in the resolved fill, boundary included. */
function fillContains(path: PolygonPath, q: HitRegion, opts: PathHitTestOptions): boolean {
  const rings = fillRings(path, opts);
  if (rings.length === 0) return false;
  const outer = compoundRegion(rings);
  const pieces = q.boundaries[0].length >= 6 ? resolveFlatFill([q.boundaries[0]], 'evenodd') : [];
  return pieces.length
    ? pieces.every((piece) => regionContains(outer, compoundRegion(piece)))
    : !anyEdge(q.boundaries, true, (ax, ay, bx, by) => segmentLeaves(outer, ax, ay, bx, by));
}

/** Whether the region `q` shares any point with `path`'s fill or with an open subpath's line, which encloses nothing. */
function fillMeets(path: PolygonPath, q: HitRegion, opts: PathHitTestOptions): boolean {
  const { closed, open } = regionSubpaths(path, opts);
  const meets: SegmentVisit = (ax, ay, bx, by) => segmentMeets(q, ax, ay, bx, by);
  if (anyEdge(open, false, meets)) return true;
  if (closed.length === 0) return false;
  const ring = q.boundaries[0];
  for (let i = 0; i < ring.length; i += 2) {
    if (pathContainsPoint(path, ring[i], ring[i + 1], opts)) return true;
  }
  if (!anyEdge(closed, true, meets)) return false;
  // No corner is filled, so the hit rests on a contour, which bounds no fill
  // where it cancels (two coincident squares under evenodd).
  return anyEdge(fillRings(path, opts), true, meets);
}

/** Whether the region `q` shares any point with the rect, edges included. */
function rectMeets(rect: Rect, q: HitRegion): boolean {
  const ring = q.boundaries[0];
  for (let i = 0; i < ring.length; i += 2) {
    if (rectContainsPoint(rect, ring[i], ring[i + 1])) return true;
  }
  return anyEdge(rectRing(rect), true, (ax, ay, bx, by) => segmentMeets(q, ax, ay, bx, by));
}

/** Returns true if `rect` lies entirely within `path`'s fill, edges included. */
export function pathContainsRect(path: Path, rect: Rect, opts: PathHitTestOptions = {}): boolean {
  if (rect.width < 0 || rect.height < 0) rect = rectBetween(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
  if (path.kind === 'rect') {
    return (
      rect.x >= path.x &&
      rect.y >= path.y &&
      rect.x + rect.width <= path.x + path.width &&
      rect.y + rect.height <= path.y + path.height
    );
  }
  return fillContains(path, rectRegion(rect), opts);
}

/** Returns true if `rect` shares any point with `path`: its fill, or an open subpath's line. */
export function pathIntersectsRect(path: Path, rect: Rect, opts: PathHitTestOptions = {}): boolean {
  if (rect.width < 0 || rect.height < 0) rect = rectBetween(rect.x, rect.y, rect.x + rect.width, rect.y + rect.height);
  if (path.kind === 'rect') return rectsIntersect(path, rect);
  return fillMeets(path, rectRegion(rect), opts);
}

/** Returns true if all of `polygon` lies inside `path`'s fill, edges included. */
export function pathContainsPolygon(
  path: Path,
  polygon: readonly Point[],
  opts: PathHitTestOptions = {},
): boolean {
  if (polygon.length === 0) return false;
  if (path.kind === 'rect') return polygon.every((p) => rectContainsPoint(path, p.x, p.y));
  return fillContains(path, polygonRegion(polygon), opts);
}

/** Returns true if `polygon` shares any point with `path`: its fill, or an open subpath's line. */
export function pathIntersectsPolygon(
  path: Path,
  polygon: readonly Point[],
  opts: PathHitTestOptions = {},
): boolean {
  if (polygon.length === 0) return false;
  const q = polygonRegion(polygon);
  return path.kind === 'rect' ? rectMeets(path, q) : fillMeets(path, q, opts);
}

/** `path`'s runs as `polygonContainsPath` and an unfilled `polygonIntersectsPath` read them: with
 *  `filled`, closed where a fill closes them; without, an open run is only its drawn line. */
function drawnRuns(path: Path, filled: boolean, opts: PathHitTestOptions): FlatSubpaths {
  if (path.kind === 'rect') return { closed: rectRing(path), open: [] };
  return filled ? regionSubpaths(path, opts) : flatSubpaths(path, opts.flattenTolerance ?? DEFAULT_FLATTEN_TOLERANCE);
}

/**
 * Returns true if all of `path` — every subpath, open ones included, beziers
 * flattened — lies inside the closed `polygon`, its edges included: the
 * inverse of {@link pathContainsPolygon}. A lasso enclosing a shape asks this.
 * With `filled: false` an open subpath is only its drawn line, so the edge a
 * fill would close it with need not lie inside.
 */
export function polygonContainsPath(
  polygon: readonly Point[],
  path: Path,
  opts: PolygonContainsPathOptions = {},
): boolean {
  if (polygon.length < 3) return false;
  const { closed, open } = drawnRuns(path, opts.filled !== false, opts);
  if (closed.length === 0 && open.length === 0) return false;
  const q = polygonRegion(polygon);
  const pieces = resolveFlatFill([q.boundaries[0]], 'evenodd');
  const outer = pieces.length ? compoundRegion(pieces.flat()) : q;
  const leaves: SegmentVisit = (ax, ay, bx, by) => segmentLeaves(outer, ax, ay, bx, by);
  if (anyEdge(open, false, leaves)) return false;
  if (opts.filled === false) return !anyEdge(closed, true, leaves);
  if (path.kind === 'rect') return regionContains(outer, rectRegion(path));
  const components = fillComponents(path, opts);
  // A fill that resolves to nothing (a collapsed contour, coincident squares under evenodd) still has its outline.
  if (components.length === 0) return !anyEdge(closed, true, leaves);
  return components.every((piece) => regionContains(outer, compoundRegion(piece)));
}

/**
 * Returns true if any of `path` meets the closed `polygon`, edges included: its
 * filled region, or the line of an open subpath, which encloses nothing. With
 * `filled: false` a closed subpath is a line too. Beziers are flattened, so a
 * control point off the curve never counts. Two vertices are a flat polygon, which meets what its line crosses.
 * The companion of {@link polygonContainsPath}; a lasso touching a shape asks this.
 */
export function polygonIntersectsPath(
  polygon: readonly Point[],
  path: Path,
  opts: PolygonIntersectsPathOptions = {},
): boolean {
  if (polygon.length < 2) return false;
  const q = polygonRegion(polygon);
  if (opts.filled !== false) return path.kind === 'rect' ? rectMeets(path, q) : fillMeets(path, q, opts);
  const { closed, open } = drawnRuns(path, false, opts);
  const meets: SegmentVisit = (ax, ay, bx, by) => segmentMeets(q, ax, ay, bx, by);
  return anyEdge(closed, true, meets) || anyEdge(open, false, meets);
}
