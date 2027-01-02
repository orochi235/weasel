/**
 * Silhouette-aware area hit-test for marquee and lasso selection.
 *
 * The per-node decision is `regionTakes` (`core/geometry/regionHit`). This
 * module supplies the scene walk and the node's drawn outline: the painter's
 * world-frame silhouette (`findShapeSilhouette`), or with no painter the pose:
 * a polygon itself, or its rect, rotated if the pose is. An `'intersect'`
 * region also takes a node by the stroke painted along that outline.
 */
import type { Node, Scene, NodeId } from 'core/scene/types';
import { invert, multiply, scale as scaleMat, transformPoint, boundsOfPath, boundsOfPaths, growRect, meanScale, linePath, pathContainsPoint, pathCrossings, PATH_M, PATH_L, PATH_Z, type Affine, type Path, type Rect } from '@weasel-js/geom';
import { pathIntersect } from '@weasel-js/geom/booleans';
import { derivedPartsOf } from 'core/scene/derived/derivedParts';
import { paintedFillPath } from '../nodeShapes/paintedFillPath';
import { regionTakesParts, somePartFill } from '../nodeShapes/derivedPainter';
import type { LassoHitMode } from 'core/adapters/types';
import {
  framedBounds,
  poseDescriptorForNode,
  type PoseDescriptor,
} from 'core/geometry/poseDescriptor';
import type { InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import { AUTO_POSE_DESCRIPTOR, isPolygonPathPose } from 'core/geometry/autoPoseDescriptor';
import {
  pickWalk,
  scenePickSource,
  type PickCandidate,
  type PickQuery,
  type ScenePickSourceOptions,
} from 'canvas/picking/pickWalk';
import { rectToPlane, toPlane, type PlaneMap } from 'core/viewport/parallax';

import type { PickingView } from 'interactions/actions/depTypes/depSchema';
import { derivedWorldBounds, findShapeInk, findShapeSilhouette, findShapeOverflow, inkReachInWorld, paintedPartsOf, shapeStrokeRegions, type NodeInk, type NodeShapes } from 'canvas/shapeTrait/NodeShape';
import { unionBounds } from 'core/geometry/unionBounds';
import { gateSnapshot } from '../sceneView/sceneLayerPaint';
import {
  polygonRegion,
  poseOutline,
  rectRegion,
  regionBoundsOf,
  regionOf,
  regionTakes,
  regionTakesByBounds,
  regionMeets,
  type SelectRegion,
} from 'core/geometry/regionHit';

/** What a region query takes back beyond leaves. */
export interface RegionQueryOptions {
  /** Default `false`: a region that takes a group and its members
   *  selects the same ink twice. A bare-adapter consumer, which has nothing
   *  to fold members back into their group, asks for them. */
  includeGroups?: boolean;
  /** The asking view's scale, for a node that sizes itself in screen pixels
   *  (`{ px }` text). `hitTestRect` and its siblings read it off the camera. */
  scale?: number;
  /** The linear world-to-screen transform when the view's axes scale differently. */
  toScreen?: Affine;
}


/** The pick options a region dep hands the shared walk: the asking view's
 *  layer gate, layer order, and camera, the surface's alpha, and what the view draws each node
 *  as: with `lod`, a group drawn as one box is taken as one item. */
export function regionPickOptions(
  view: PickingView | undefined,
  alphaOf: ((id: string) => number) | undefined,
  lod?: ScenePickSourceOptions<unknown>['lod'],
): ScenePickSourceOptions<unknown> {
  const camera = view?.get?.();
  return {
    ...(alphaOf ? { alphaOf } : {}),
    ...(view?.layerIsPainted ? { layerIsPainted: gateSnapshot((layer: string) => view.layerIsPainted!(layer)) } : {}),
    ...(view?.layerRanks ? { layerRanks: () => view.layerRanks!() } : {}),
    ...(camera ? { camera } : {}),
    ...(lod ? { lod } : {}),
  };
}

/** Marquee entry point: every node the rect `bounds` meets. */
export function hitTestRect(
  scene: Scene<unknown, string, unknown>,
  bounds: Rect,
  opts?: ScenePickSourceOptions<unknown>,
  descriptor: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR,
  query: RegionQueryOptions = {},
): NodeId[] {
  return walkArea(scene, rectRegion(bounds), 'intersect', opts, descriptor, query);
}

/**
 * Every node an arbitrary closed area polygon meets. `area` is interleaved
 * `[x0,y0,x1,y1,…]`; `areaBounds` is its AABB, derived when omitted.
 */
export function hitTestAreaPolygon(
  scene: Scene<unknown, string, unknown>,
  area: ArrayLike<number>,
  areaBounds?: Rect,
  /** True when `area` IS its own bounding rect, so `areaBounds` containment
   *  implies containment in the area proper. Never pass this for a lasso
   *  polygon — a node inside the hull's box can miss the hull. */
  areaIsRect = false,
  /** The asking view's alpha and layer accessors. A bare scene answers for
   *  itself; a view that dims or reorders layers has to supply its own. */
  opts?: ScenePickSourceOptions<unknown>,
  /** How to read this scene's poses. Default `AUTO_POSE_DESCRIPTOR`. */
  descriptor: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR,
  query: RegionQueryOptions = {},
): NodeId[] {
  const region = regionOf(area, areaBounds, areaIsRect);
  return region ? walkArea(scene, region, 'intersect', opts, descriptor, query) : [];
}

/**
 * Lasso entry point: which nodes a closed lasso polygon picks under `mode`
 * (see `regionTakes`).
 */
export function hitTestLassoPolygon(
  scene: Scene<unknown, string, unknown>,
  polygon: ReadonlyArray<{ x: number; y: number }>,
  mode: LassoHitMode,
  opts?: ScenePickSourceOptions<unknown>,
  descriptor: PoseDescriptor<unknown> = AUTO_POSE_DESCRIPTOR,
  query: RegionQueryOptions = {},
): NodeId[] {
  const region = polygonRegion(polygon);
  return region ? walkArea(scene, region, mode, opts, descriptor, query) : [];
}

/** `shape` as a region reads it: a polygon path's open subpaths enclose
 *  nothing when the node's painter lays down no fill. */
function asInked(filled: () => boolean, shape: Path): Path {
  if (shape.kind !== 'polygon') return shape;
  return filled() ? shape : { ...shape, openFill: 'none' };
}

/** The walk every region query shares: skip groups unless asked, gate on
 *  the clip, and let `regionTakes` decide each node. */
function walkArea(
  scene: Scene<unknown, string, unknown>,
  region: SelectRegion,
  mode: LassoHitMode,
  opts: ScenePickSourceOptions<unknown> | undefined,
  descriptor: PoseDescriptor<unknown>,
  query: RegionQueryOptions,
): NodeId[] {
  const src = scenePickSource(scene, { ...opts, index: { descriptor } });
  const cameraScale = opts?.camera?.scale;
  const scaled = cameraScale && query.scale === undefined ? {
    ...query, scale: meanScale(cameraScale), toScreen: query.toScreen ?? scaleMat(cameraScale.x, cameraScale.y),
  } : query;
  return pickWalk<unknown>(src, regionPickQuery(region, mode, descriptor, scaled)) as NodeId[];
}

function pathOfRegion(r: SelectRegion): Path {
  if (r.isRect) return { kind: 'rect', ...r.bounds };
  return {
    kind: 'polygon',
    commands: Uint8Array.from([...r.verts.map((_, i) => i === 0 ? PATH_M : PATH_L), PATH_Z]),
    coords: Float32Array.from(r.coords),
    fillRule: 'evenodd',
  };
}

const hasArea = (path: Path): boolean => boundsOfPaths([path]) !== null;

function clippedRegionTest(r: SelectRegion): (clip: Path, paint: Path) => boolean {
  let held: WeakMap<Path, Path> | undefined;
  let region: Path | undefined;
  const flat = r.verts.length < 3 || r.bounds.width === 0 || r.bounds.height === 0;
  return (clip, paint) => {
    if (flat) {
      if (regionMeets(r, pathIntersect(clip, paint))) return true;
      const { x, y, width, height } = r.bounds;
      const line = region ??= r.verts.length === 2 ? linePath(r.verts[0]!, r.verts[1]!)
        : linePath({ x, y }, { x: x + width, y: y + height });
      return pathCrossings([line, paint], { self: false }).some((crossing) => pathContainsPoint(clip, crossing.x, crossing.y));
    }
    let carved = (held ??= new WeakMap()).get(clip);
    if (carved === undefined) {
      carved = pathIntersect(region ??= pathOfRegion(r), clip);
      held.set(clip, carved);
    }
    return hasArea(carved) && (hasArea(pathIntersect(carved, paint)) || pathCrossings([carved, paint], { self: false }).length > 0);
  };
}

/** The smallest singular value bounds the world reach of a screen pixel in every direction. */
function leastStretch([a, b, c, d]: Affine): number {
  const largest = (Math.hypot(a + d, b - c) + Math.hypot(a - d, b + c)) / 2;
  return largest === 0 ? 0 : Math.abs(a * d - b * c) / largest;
}

/** The query a marquee or a lasso over `r` asks of each node. */
export function regionPickQuery(
  r: SelectRegion,
  mode: LassoHitMode,
  descriptor: PoseDescriptor<unknown>,
  query: RegionQueryOptions,
): PickQuery<unknown> {
  const { scale, toScreen } = query;
  const inkScale = toScreen === undefined ? scale ?? 1 : leastStretch(toScreen);
  const strokeScale = toScreen === undefined ? scale : { toScreen };
  const sized = scale === undefined ? {} : { scale };
  const meetsClipped = clippedRegionTest(r);
  // Null for a node that draws nothing, which has no box to test: `boundsOfPath` would put one at the origin.
  const extentOf = (node: PickCandidate<unknown>, pose: unknown, derived: Path | null | undefined, shapes: NodeShapes | undefined, includeOverflow: boolean) => {
    if (derived === null) return null;
    const g = poseDescriptorForNode(descriptor, node);
    const own = derivedPartsOf(derived) !== undefined && paintedPartsOf(node as never, derived, shapes) === undefined
      ? findShapeSilhouette(node as never, pose, { derivedPath: derived, shapes, ...sized }) : null;
    const box = own ? boundsOfPaths([own]) : derived ? derivedWorldBounds(derived, pose) : regionBoundsOf(node, pose, g);
    const overflow = includeOverflow
      ? findShapeOverflow(node as never, pose, { derivedPath: derived, shapes, ...sized })
      : null;
    return overflow ? (box === null ? overflow : unionBounds([box, overflow])!) : box;
  };
  return {
    includeGroups: query.includeGroups === true,
    intersectClips: true,
    wholeNode: mode !== 'intersect',
    ofPaint: () => regionPickQuery(r, mode, AUTO_POSE_DESCRIPTOR, query),
    ...(inkScale > 0 ? { broad: { box: r.bounds, pxPerWorld: inkScale } } : {}),
    ...sized,
    clipAdmits: (clip, node, pose, derived, shapes, inherited) => {
      const extent = extentOf(node, pose, derived, shapes, true);
      if (extent === null) return false;
      const g = poseDescriptorForNode(descriptor, node);
      const shape = shapeRegion(node, pose, derived, inherited, shapes, scale, () =>
        poseOutline(isPolygonPathPose(pose) ? pose : framedBounds(pose, g), extent), toScreen);
      const ink = shape.ink();
      if (overlapOf(ink ? growRect(extent, inkReachInWorld(ink, pose, inkScale)) : extent, r.bounds) === null) return false;
      return shape.meets((paint) => meetsClipped(clip, paint), () => meetsClipped(clip, shape.outline()));
    },
    hits: (node, pose, derived, inherited, shapes) => {
      const g = poseDescriptorForNode(descriptor, node);
      const b = extentOf(node, pose, derived, shapes, mode !== 'centers');
      if (b === null) return false;
      const parts = mode === 'centers' ? undefined : paintedPartsOf(node as never, derived, shapes);
      if (parts !== undefined && mode !== 'centers') return regionTakesParts(node, parts, pose, r, mode, strokeScale, inherited);
      const decided = regionTakesByBounds(r, mode, b);
      const shape = shapeRegion(node, pose, derived, inherited, shapes, scale, () =>
        poseOutline(isPolygonPathPose(pose) ? pose : framedBounds(pose, g), b), toScreen);
      const byOutline = () => decided ?? regionTakes(r, mode, b, shape.outline, shape.filled);
      if (mode === 'centers') return byOutline();
      if (mode === 'enclosed') {
        if (derived == null) return byOutline();
        return shape.enclosed((paint) => regionTakes(r, mode, boundsOfPath(paint), () => paint), byOutline);
      }
      const ink = shape.ink();
      if (decided === false && (!ink || regionTakesByBounds(r, mode, growRect(b, inkReachInWorld(ink, pose, inkScale))) === false)) return false;
      return shape.meets((paint) => regionMeets(r, paint), byOutline);
    },
    inPlane: (m) => {
      const fromPlane = scaleMat(1 / m.scale.x, 1 / m.scale.y);
      return regionPickQuery(regionInPlane(r, m), mode, descriptor, {
        ...query, scale: scale === undefined ? undefined : scale / meanScale(m.scale),
        toScreen: multiply(toScreen ?? scaleMat(scale ?? 1, scale ?? 1), fromPlane),
      });
    },
    // A copy is tested by every walk, so the query carried into one asks no index.
    inCopy: (m) => {
      const fromCopy = invert(m);
      if (fromCopy === null) return undefined;
      return {
        ...regionPickQuery(regionInCopy(r, m), mode, descriptor, {
          ...query, scale: (scale ?? 1) / Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])),
          toScreen: multiply(toScreen ?? scaleMat(scale ?? 1, scale ?? 1), fromCopy),
        }),
        broad: undefined,
      };
    },
  };
}

/** The fill outline and stroke regions shared by area and range picks. */
export function shapeRegion(
  node: PickCandidate<unknown>, pose: unknown, derived: Path | null | undefined,
  inherited: InheritedPaint | undefined, shapes: NodeShapes | undefined, scale: number | undefined,
  fallback: () => Path, toScreen?: Affine,
) {
  const target = node as Node<unknown, string, unknown>;
  const options = { derivedPath: derived, inherited, shapes, scale };
  let held: NodeInk | null | undefined;
  const ink = () => held === undefined ? (held = findShapeInk(target, pose, options)) : held;
  const filled = () => ink()?.filled !== false;
  const outline = () => asInked(filled, findShapeSilhouette(target, pose, options) ?? derived ?? fallback());
  const stroke = () => {
    const value = ink();
    return value === null ? [] : shapeStrokeRegions(target, pose, value, options, toScreen === undefined ? scale : { toScreen });
  };
  const fill = () => ink()?.filled ? paintedFillPath(outline()) : null;
  return {
    ink, filled, outline, stroke,
    enclosed(takes: (path: Path) => boolean, outlineHit: () => boolean): boolean {
      const body = fill();
      const bands = stroke().filter(hasArea);
      if (!body && bands.length === 0) return outlineHit();
      return (body === null || takes(body)) && bands.every(takes);
    },
    meets(hit: (path: Path) => boolean, outlineHit: () => boolean): boolean {
      const value = ink();
      if (value === null) return outlineHit();
      const parts = paintedPartsOf(target, derived, shapes);
      const body = parts ? null : fill();
      if (parts ? somePartFill(parts, target, pose, inherited, hit) : body !== null && hit(body)) return true;
      const bands = stroke();
      if (bands.some(hit)) return true;
      if ((parts ? value.filled : body !== null) || value.stroke || bands.length > 0) return false;
      return outlineHit();
    },
  };
}

/** Where `a` and `b` meet, edges inclusive, or null where they do not. */
function overlapOf(a: Rect | null, b: Rect): Rect | null {
  if (a === null) return null;
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const width = Math.min(a.x + a.width, b.x + b.width) - x, height = Math.min(a.y + a.height, b.y + b.height) - y;
  return width >= 0 && height >= 0 ? { x, y, width, height } : null;
}

/** `r` carried into a plane's world. The map is axis-aligned, so a rect stays
 *  one; a flipped axis reverses the winding, which no region test reads. */
function regionInPlane(r: SelectRegion, m: PlaneMap): SelectRegion {
  const coords: number[] = [];
  for (const v of r.verts) {
    const p = toPlane(m, v);
    coords.push(p.x, p.y);
  }
  return regionOf(coords, rectToPlane(m, r.bounds), r.isRect)!;
}

/** `r` carried by an affine into a copy's source frame. A rect stays one only
 *  while the map keeps the axes; a turn makes it a polygon. */
function regionInCopy(r: SelectRegion, m: Affine): SelectRegion {
  const coords: number[] = [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of r.verts) {
    const [x, y] = transformPoint(m, v.x, v.y);
    coords.push(x, y);
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const keepsAxes = (m[1] === 0 && m[2] === 0) || (m[0] === 0 && m[3] === 0);
  return regionOf(coords, { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, r.isRect && keepsAxes)!;
}
