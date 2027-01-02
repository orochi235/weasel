/**
 * The one answer to "how big is the thing this in-flight insert is making",
 * shared by the preview paint, the commit, and the gesture's reported bounds.
 *
 * The drag AABB alone is NOT the answer. `insertAction` hands over an
 * `extras` payload that can carry richer geometry than the drag rect, and
 * where it does, that geometry is the shape: a pencil that loops back to its
 * start produces a zero-area drag rect around a trail that swept the page.
 */
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { finiteOr } from '@weasel-js/registry';
import { planeMatrix, planeToPlane, rectToPlane, type PlaneMap } from 'core/viewport/parallax';
import type { OngoingOverlay } from '@weasel-js/routing';
import { boundsOfPath, ellipsePath, linePath, polylineFromPoints, rectPath, regularPolygonPath, schneiderFit, starPath, transformPath, type Affine, type Path, type Point, type Rect } from '@weasel-js/geom';
import { SHAPE_DEFAULTS, shapeCountFor } from 'domains/paths/shapeGenerator';

/** The fields of an `insertPreview` overlay this needs. `canvas/deps/insert`
 *  passes the equivalent from its own `(bounds, extras)` commit arguments. */
export interface InsertPreviewLike {
  shape: string;
  bounds: Rect;
  extras: unknown;
  /** See the `insertPreview` overlay's `lands`. */
  lands?: Rect;
}

/** Resolved preview geometry, in the terms the path builders take. */
export type InsertPreviewGeometry =
  | { kind: 'box' }
  | { kind: 'line'; a: Point; b: Point }
  | { kind: 'polygon'; center: Point; radius: number; sides: number; rotation: number }
  | {
      kind: 'star';
      center: Point;
      outerRadius: number;
      innerRadius: number;
      points: number;
      rotation: number;
    }
  | { kind: 'pencil'; samples: ReadonlyArray<Point>; path?: Path }
  /** A shape fitted to where it lands, which a regular polygon's terms no longer hold. */
  | { kind: 'path'; path: Path };

/** An in-flight insert's shape, resolved from its drag rect and `extras`. */
export interface InsertPreviewExtent {
  /** The insert kind, verbatim from the caller. */
  shape: string;
  /** World-space AABB of `geometry` — the extent. */
  bounds: Bounds;
  geometry: InsertPreviewGeometry;
}

/** The outline shown during the gesture, also used to measure transformed preview copies. */
export function insertPreviewPath({ shape, bounds, geometry }: InsertPreviewExtent): Path {
  switch (geometry.kind) {
    case 'box': return shape === 'ellipse' ? ellipsePath(bounds) : rectPath(bounds.x, bounds.y, bounds.width, bounds.height);
    case 'line': return linePath(geometry.a, geometry.b);
    case 'polygon': return regularPolygonPath(geometry.center, geometry.radius, geometry.sides, geometry.rotation);
    case 'star': return starPath(geometry.center, geometry.outerRadius, geometry.points, geometry.innerRadius, geometry.rotation);
    case 'path': return geometry.path;
    case 'pencil': return geometry.path ?? pencilPath(geometry.samples);
  }
}

function pencilPath(samples: readonly Point[]): Path {
  return samples.length >= 4 ? schneiderFit(samples, 2.0) : polylineFromPoints(samples);
}

/** The `insertPreview` member of `OngoingOverlay`, which `insertAction` publishes during a drag-to-insert. */
export type InsertPreviewOverlay = Extract<OngoingOverlay, { kind: 'insertPreview' }>;

/** Resolve an in-flight insert's geometry and world AABB. Uses the geometry in
 *  `extras` where the shape carries it; an unknown shape falls back to its drag
 *  rect. With `lands`, the geometry is fitted to that box. */
export function insertPreviewExtent(ov: InsertPreviewLike): InsertPreviewExtent {
  const made = extentOf(ov);
  return ov.lands ? fitted(made, ov.lands) : made;
}

/**
 * Whether an extent has a preview to draw, which the paint and the gesture's reported bounds both ask: a pencil
 * needs two samples, a line some length, and every other shape some area, as the insert commits it.
 */
export function isInsertPreviewDrawn({ bounds, geometry }: InsertPreviewExtent): boolean {
  if (geometry.kind === 'pencil') return geometry.samples.length >= 2;
  if (geometry.kind === 'line') return bounds.width !== 0 || bounds.height !== 0;
  return bounds.width !== 0 && bounds.height !== 0;
}

/** `e`, measured in `from`'s world, as `to`'s world sees it (`null` being the camera's): an insert carried onto a
 *  layer of another parallax plane than the one it was drawn in. `e` itself when they are one world. */
export function insertExtentInPlane(e: InsertPreviewExtent, from: PlaneMap | null, to: PlaneMap | null): InsertPreviewExtent {
  const m = planeToPlane(from, to);
  return m === null ? e : transformed(e, planeMatrix(m), rectToPlane(m, e.bounds));
}

/** `e` scaled and moved so its extent is `to`. An axis it has no extent on only moves. */
function fitted(e: InsertPreviewExtent, to: Bounds): InsertPreviewExtent {
  const b = e.bounds;
  if (b.x === to.x && b.y === to.y && b.width === to.width && b.height === to.height) return e;
  const sx = b.width === 0 ? 1 : to.width / b.width;
  const sy = b.height === 0 ? 1 : to.height / b.height;
  const m: Affine = [sx, 0, 0, sy, to.x - b.x * sx, to.y - b.y * sy];
  const bounds = { x: to.x, y: to.y, width: b.width === 0 ? 0 : to.width, height: b.height === 0 ? 0 : to.height };
  return transformed(e, m, positiveBox(bounds));
}

function transformed(e: InsertPreviewExtent, m: Affine, bounds: Bounds): InsertPreviewExtent {
  const at = (p: Point): Point => ({ x: m[0] * p.x + m[4], y: m[3] * p.y + m[5] });
  const g = e.geometry;
  switch (g.kind) {
    case 'box': return { ...e, bounds };
    case 'line': return { ...e, bounds, geometry: { kind: 'line', a: at(g.a), b: at(g.b) } };
    case 'pencil': return {
      ...e, bounds,
      geometry: { kind: 'pencil', samples: g.samples.map(at), path: transformPath(insertPreviewPath(e), m) },
    };
    case 'path': return { ...e, bounds, geometry: { kind: 'path', path: transformPath(g.path, m) } };
    case 'polygon':
      return { ...e, bounds, geometry: { kind: 'path', path: transformPath(regularPolygonPath(g.center, g.radius, g.sides, g.rotation), m) } };
    case 'star':
      return {
        ...e, bounds,
        geometry: { kind: 'path', path: transformPath(starPath(g.center, g.outerRadius, g.points, g.innerRadius, g.rotation), m) },
      };
  }
}

function positiveBox({ x, y, width, height }: Bounds): Bounds {
  return {
    x: width < 0 ? x + width : x,
    y: height < 0 ? y + height : y,
    width: Math.abs(width),
    height: Math.abs(height),
  };
}

function extentOf(ov: InsertPreviewLike): InsertPreviewExtent {
  const b = ov.bounds;
  // `extras` is opaque: one missing reads as no geometry, which each shape falls back from.
  const extras: object = typeof ov.extras === 'object' && ov.extras !== null ? ov.extras : {};
  const box = positiveBox(b);

  switch (ov.shape) {
    case 'line': {
      const e = extras as Partial<{ a: Point; b: Point }>;
      const a = pointOr(e.a, { x: b.x, y: b.y });
      const b2 = pointOr(e.b, { x: b.x + b.width, y: b.y + b.height });
      return { shape: ov.shape, bounds: aabbOf([a, b2]) ?? box, geometry: { kind: 'line', a, b: b2 } };
    }
    case 'polygon': {
      const e = extras as Partial<{
        sides: number; rotation: number; center: Point; radius: number;
      }>;
      const center = pointOr(e.center, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
      const radius = finiteOr(e.radius, Math.min(b.width, b.height) / 2);
      const sides = shapeCountFor(e.sides, SHAPE_DEFAULTS.sides);
      const rotation = finiteOr(e.rotation, 0);
      return {
        shape: ov.shape,
        bounds: boxOf(regularPolygonPath(center, radius, sides, rotation)),
        geometry: { kind: 'polygon', center, radius, sides, rotation },
      };
    }
    case 'star': {
      const e = extras as Partial<{
        points: number; innerRadiusRatio: number; rotation: number;
        center: Point; outerRadius: number;
      }>;
      const center = pointOr(e.center, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
      const outerRadius = finiteOr(e.outerRadius, Math.min(b.width, b.height) / 2);
      const innerRadius = outerRadius * finiteOr(e.innerRadiusRatio, SHAPE_DEFAULTS.innerRadiusRatio);
      const points = shapeCountFor(e.points, SHAPE_DEFAULTS.points);
      const rotation = finiteOr(e.rotation, 0);
      return {
        shape: ov.shape,
        bounds: boxOf(starPath(center, outerRadius, points, innerRadius, rotation)),
        geometry: { kind: 'star', center, outerRadius, innerRadius, points, rotation },
      };
    }
    case 'pencil': {
      const e = extras as Partial<{ samples: ReadonlyArray<Point> }>;
      const samples = Array.isArray(e.samples) ? e.samples.filter(isFinitePoint) : [];
      const path = pencilPath(samples);
      return {
        shape: ov.shape,
        bounds: samples.length >= 2 ? boxOf(path) : aabbOf(samples) ?? box,
        geometry: { kind: 'pencil', samples, path },
      };
    }
    default:
      return { shape: ov.shape, bounds: box, geometry: { kind: 'box' } };
  }
}

const isFinitePoint = (p: unknown): p is Point =>
  typeof p === 'object' && p !== null && Number.isFinite((p as Point).x) && Number.isFinite((p as Point).y);
const pointOr = (p: unknown, fallback: Point): Point => (isFinitePoint(p) ? p : fallback);

/** A radial shape's extent is the box of the shape it makes, as the commit stores it. */
function boxOf(path: Path): Bounds {
  const { x, y, width, height } = boundsOfPath(path);
  return { x, y, width, height };
}

function aabbOf(pts: ReadonlyArray<Point>): Bounds | null {
  if (pts.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
