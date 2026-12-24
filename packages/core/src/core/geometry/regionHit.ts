/**
 * Whether a marquee or a lasso takes one node: the per-node decision the
 * scene's area walk (`canvas/deps/hitTestArea`) makes.
 *
 * What a node draws is not knowable here — the painters sit above `core/` — so
 * the caller hands in the node's outline as a thunk, asked for only when the
 * bounds cannot decide. A pose that is itself a polygon path is its own
 * outline and never asks.
 */
import {
  boxContainsBox,
  polygonContainsPoint,
  polygonContainsPath,
  rectBetween,
  polygonIntersectsPath,
  type Path,
  type PolygonPath, rectsCross,
} from '@weasel-js/geom';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { LassoHitMode } from 'core/adapters/types';
import { nodeMemo } from 'core/scene/nodeMemo';
import type { Vec2 } from './vec2';
import { pathThroughPoseFrame, poseFrameOf } from '@weasel-js/geom';
import { visualBoundsViaDescriptor, type PoseDescriptor } from './poseDescriptor';

/** A closed selection area: a marquee rect or a lasso polygon. */
export interface SelectRegion {
  /** The area's vertices; the closing edge back to the first is implicit. */
  readonly verts: readonly Vec2[];
  /** `verts` interleaved as `[x0, y0, x1, y1, …]`. */
  readonly coords: readonly number[];
  readonly bounds: Bounds;
  /** True when the area is its own bounding rect, so a node inside `bounds`
   *  is inside the area without further work. Never true for a lasso: a node
   *  inside the hull's box can still miss the hull. */
  readonly isRect: boolean;
}

/** A marquee's region. A negative width or height reaches back from `x` or `y`, as a drag up and to the left does. */
export function rectRegion(r: Bounds): SelectRegion {
  const { x, y, width: w, height: h } = r;
  return regionOf([x, y, x + w, y, x + w, y + h, x, y + h], rectBetween(x, y, x + w, y + h), true)!;
}

/** A region from interleaved coords. `bounds` is derived when omitted; `null`
 *  when there are no coords to bound. */
export function regionOf(
  coords: ArrayLike<number>,
  bounds?: Bounds,
  isRect = false,
): SelectRegion | null {
  const verts: Vec2[] = [];
  const flat: number[] = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i + 1 < coords.length; i += 2) {
    const x = coords[i], y = coords[i + 1];
    verts.push({ x, y });
    flat.push(x, y);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (verts.length === 0) return null;
  return {
    verts,
    coords: flat,
    bounds: bounds ?? { x: minX, y: minY, width: maxX - minX, height: maxY - minY },
    isRect,
  };
}

/** A lasso's region, or `null` for fewer than two distinct vertices. Two make a flat region that meets what its
 *  line crosses and encloses nothing. */
export function polygonRegion(polygon: ReadonlyArray<Vec2>): SelectRegion | null {
  if (polygon.every((p) => p.x === polygon[0].x && p.y === polygon[0].y)) return null;
  const coords: number[] = [];
  for (const p of polygon) coords.push(p.x, p.y);
  return regionOf(coords);
}

/** A pose that is its own drawn outline. */
export function isSilhouettePose(pose: unknown): pose is PolygonPath {
  return pose !== null && typeof pose === 'object' && (pose as Path).kind === 'polygon';
}

/**
 * The box a region fast-rejects a node against: a silhouette pose's own bounds,
 * else the pose's visual bounds — which for a rotated pose is the box of its
 * rotated ink, reaching past the pose box. `g` is the node's descriptor.
 */
export function regionBoundsOf(node: object, pose: unknown, g: PoseDescriptor<unknown>): Bounds {
  // Memo is silhouettes-only: a rect pose's bounds are the pose itself, and
  // memoizing it costs more than it saves. The result may be shared; never mutate it.
  return isSilhouettePose(pose)
    ? nodeMemo(node, 'aabb', pose, () => g.getBounds(pose))
    : visualBoundsViaDescriptor(pose, g);
}

/** The outline of a node nothing paints: its pose rect through the pose's
 *  frame, else its visual bounds `b`. A pose only its descriptor can read
 *  comes in as its `framedBounds`. */
export function poseOutline(pose: unknown, b: Bounds): Path {
  if (poseFrameOf(pose)) {
    const p = pose as Bounds;
    return pathThroughPoseFrame({ kind: 'rect', x: p.x, y: p.y, width: p.width, height: p.height }, pose);
  }
  return { kind: 'rect', x: b.x, y: b.y, width: b.width, height: b.height };
}

/**
 * What `b` alone decides of {@link regionTakes}, or undefined when the
 * outline has to be asked: a caller that builds the outline's thunks per node
 * asks this first and builds them only for the nodes it leaves open.
 */
export function regionTakesByBounds(region: SelectRegion, mode: LassoHitMode, b: Bounds): boolean | undefined {
  if (
    !Number.isFinite(b.x) || !Number.isFinite(b.y) ||
    !Number.isFinite(b.width) || !Number.isFinite(b.height)
  ) {
    return false;
  }
  const ab = region.bounds;
  if (
    b.x >= ab.x + ab.width || b.x + b.width <= ab.x ||
    b.y >= ab.y + ab.height || b.y + b.height <= ab.y
  ) {
    return false;
  }
  if (mode === 'centers') {
    return polygonContainsPoint(region.coords, b.x + b.width / 2, b.y + b.height / 2);
  }
  // Swallowed whole by a marquee: no outline can change the answer.
  if (mode === 'intersect' && region.isRect && boxContainsBox(
    [ab.x, ab.y, ab.x + ab.width, ab.y + ab.height],
    [b.x, b.y, b.x + b.width, b.y + b.height],
  )) return true;
  return undefined;
}

/**
 * Whether `region` takes a node under `mode`, given its pose, its bounds `b`
 * from {@link regionBoundsOf}, and its drawn outline on demand.
 *
 * - `intersect` — the outline meets the region anywhere: its interior too,
 *   unless `filled` says nothing paints it.
 * - `enclosed` — the whole outline lies inside it, and the edge a fill closes
 *   an open subpath with too, unless `filled` says nothing paints it.
 * - `centers` — the center of `b` lies inside it.
 *
 * `b` only rejects: it encloses the outline and may reach past it, so a node
 * is taken by the outline alone. A node without finite bounds is never taken.
 */
export function regionTakes(
  region: SelectRegion,
  mode: LassoHitMode,
  pose: unknown,
  b: Bounds,
  outline: () => Path,
  filled: () => boolean = () => true,
): boolean {
  const decided = regionTakesByBounds(region, mode, b);
  if (decided !== undefined) return decided;
  const ab = region.bounds;
  const silhouette = isSilhouettePose(pose);
  if (mode === 'enclosed') {
    // A silhouette pose's bounds are its outline's: sticking out of the
    // region's box, it cannot be inside the region.
    if (silhouette && !boxContainsBox(
      [ab.x, ab.y, ab.x + ab.width, ab.y + ab.height],
      [b.x, b.y, b.x + b.width, b.y + b.height],
    )) return false;
    return polygonContainsPath(region.verts, silhouette ? pose : outline(), { filled: filled() });
  }
  const drawn = silhouette ? pose : outline();
  if (!filled()) return polygonIntersectsPath(region.verts, drawn, { filled: false });
  // Two axis-aligned rects meet exactly when their boxes cross, a flat one included.
  if (drawn.kind === 'rect' && region.isRect) {
    return rectsCross(drawn, ab);
  }
  return polygonIntersectsPath(region.verts, drawn);
}
