/**
 * What the Girth tool reads and writes: the stroke edge under a point, the
 * width point a press on it moves — inserting an anchor where the press falls
 * between two — and the per-vertex widths a drag leaves behind.
 */
import {
  anchorEntriesOf, anchorOriginsOf, countPathAnchors, editAnchorSetTracked, insertAnchorOnSegment, nearestOnSegment, samePolygon, scaleDelta, viewToMat3,
  type PointOrigin, type PolygonPath, type Point,
} from '@weasel-js/geom';
import {
  blendVertexWidths, type HalfWidths, type Stroke, type VertexWidth, vertexHalfWidths, vertexWidthFromSides,
  resolveScreenLength,
} from '@weasel-js/paint';
import { worldFlattenTolerance } from '@weasel-js/renderer';
import { nearestStrokeEdge, strokeEdgesAtAnchors, type AnchorNormal, type StrokeEdgeHit, type StrokeEdgeSegment, type StrokeSide } from '@weasel-js/stroke';
import {
  anchorDataPatch, documentOf, hasDerivedPathGeometry, pathNodesOf, withPath, type PathNode, type SceneNode,
  type AnyScene,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { anchorNormals, anchorPoints, lengthsToEnds, placeOn, type PathPlace } from './girthPath';

/** A stroked path node and its centerline in world space. */
export interface GirthTarget extends PathNode {
  stroke: Stroke;
  /** The stroke's own width in world units: what an unset entry takes. */
  fallback: number;
}

/** A stroke edge found under a point, and the width point a press there
 *  moves: anchor `index`, or one inserted at `place` when `index` is null. */
export type GirthEdgeHit = {
  target: GirthTarget;
  edge: StrokeEdgeHit;
  /** Where the width point sits, or will. */
  at: Point;
} & ({ index: number; place?: undefined } | { index: null; place: PathPlace });

/**
 * The width point a drag edits, on a node's geometry as the press leaves it:
 * `path` gained an anchor at `index` when the press fell between two.
 */
export interface GirthGrip {
  target: GirthTarget;
  /** The world path, with the inserted anchor if there is one. */
  path: PolygonPath;
  /** One entry per anchor of `path` as `countPathAnchors` counts them; `NaN` takes the stroke's own width. */
  widths: VertexWidth[];
  /** The width point's anchor, by flat `pathToAnchors` index, and the `widths` entries it holds. */
  index: number;
  entries: readonly number[];
  at: Point;
  inserted: boolean;
  /** Where each point of `path` came from on the target's path, when an anchor was inserted: what the node's other
   *  per-anchor data, its vertex colors, is carried through. */
  origins?: readonly (PointOrigin | null)[];
  /** Where between two of the target path's anchors an inserted one went, which blends their widths. */
  segment?: StrokeEdgeSegment;
  /** The edge taken hold of, and the unit normal it moves along. */
  side: StrokeSide;
  normal: Point;
  /** Each edge's distance from the path at the width point before the drag, as stored: neither alignment nor the nib applied. */
  start: HalfWidths;
  /** What the nib multiplies a stored width by there, so a drag moves the
   *  edge as drawn. */
  factor: number;
}

/** A reach in screen px, and the view's zoom on each axis that lands a world distance on screen. */
export interface GirthReach {
  px: number;
  scale: Point;
}

/** How far a world-space delta runs on screen. */
function screenLength(dx: number, dy: number, reach: GirthReach): number {
  const s = scaleDelta(dx, dy, reach.scale);
  return Math.hypot(s.x, s.y);
}

/** Whether `entry` gives either edge a distance of its own. */
export function isWidthSet(entry: VertexWidth | undefined): boolean {
  const { left, right } = vertexHalfWidths(entry, NaN);
  return !Number.isNaN(left) || !Number.isNaN(right);
}

/** The node's stroke, when it paints one along an editable path. */
function targetOf(scene: AnyScene, node: SceneNode<unknown, string, unknown>, scale: number): GirthTarget | null {
  if (node.kind !== 'mark' || hasDerivedPathGeometry(node) || scene.isLocked(node.id) || scene.isHidden(node.id)) return null;
  const stroke = (node.data as { stroke?: Stroke | null } | null)?.stroke;
  if (!stroke?.paint) return null;
  const [found] = pathNodesOf(scene, [node.id]);
  return found ? { ...found, stroke, fallback: resolveScreenLength(stroke.width ?? 1, scale) } : null;
}

/** The node `id` names, as a stroke the Girth tool can edit, or null when it is gone or is not one. */
export function girthTargetOf(scene: AnyScene, id: string, scale: number): GirthTarget | null {
  const node = scene.get(id as NodeId);
  return node ? targetOf(scene, node, scale) : null;
}

/** The scene's strokes the Girth tool can edit, topmost first. `scale` resolves a `{ px }` width. */
function* targetsTopDown(scene: AnyScene, scale: number): Generator<GirthTarget> {
  const nodes = scene.renderOrderNodes();
  for (let i = nodes.length - 1; i >= 0; i--) {
    const target = targetOf(scene, nodes[i], scale);
    if (target) yield target;
  }
}

/** The topmost stroke with a set width point whose line across it passes within `reach` of `(x, y)` on
 *  screen, and that point's index: a stroke above it with none there does not hide it. */
export function setWidthPointAt(
  scene: AnyScene, x: number, y: number, scale: number, reach: GirthReach,
): { target: GirthTarget; index: number } | null {
  for (const target of targetsTopDown(scene, scale)) {
    const index = widthPointNear(target, x, y, reach);
    if (index >= 0) return { target, index };
  }
  return null;
}

/** The topmost stroke edge within `reach` of `(x, y)` on screen, and the width point a press there moves. */
export function widthEdgeAt(scene: AnyScene, x: number, y: number, scale: number, reach: GirthReach): GirthEdgeHit | null {
  for (const target of targetsTopDown(scene, scale)) {
    const hit = widthEdgeOn(target, x, y, scale, reach);
    if (hit) return hit;
  }
  return null;
}

/** `target`'s edge within `reach` of `(x, y)` on screen, and the width point a
 *  press there moves: the corner whose cut it lies on, the anchor within `reach` along the path, or a new one. */
export function widthEdgeOn(target: GirthTarget, x: number, y: number, scale: number, reach: GirthReach): GirthEdgeHit | null {
  // Curves are flattened as finely as the renderer draws them at this zoom, so the edge measured is the one seen.
  const flattenTolerance = worldFlattenTolerance(undefined, viewToMat3({ x: 0, y: 0, scale: reach.scale }));
  const edge = nearestStrokeEdge(target.path, target.stroke, x, y, { scale, flattenTolerance });
  if (!edge || screenLength(x - edge.outline.x, y - edge.outline.y, reach) > reach.px) return null;
  const found = { target, edge };
  const anchors = anchorPoints(target.path);
  // A cut corner's outline is that corner's anchor's: an anchor inserted there would shorten the sides it cuts.
  const { corner } = edge;
  const cut = corner === undefined ? -1 : anchorEntriesOf(target.path).findIndex((entries) => entries.includes(corner));
  if (cut >= 0) return { ...found, index: cut, at: anchors[cut] };
  const place = placeOn(target.path, edge.segment, edge);
  if (!place) return null;
  // Past either end the path only gets farther, so no other anchor is nearer along it.
  const [back, on] = lengthsToEnds(target.path, place, reach.scale);
  if (Math.min(back, on) > reach.px) return { ...found, index: null, place, at: { x: edge.x, y: edge.y } };
  const index = place.ends[back < on ? 0 : 1];
  return { ...found, index, at: anchors[index] };
}

/** `target`'s per-vertex widths, one per anchor as `countPathAnchors` counts them; `NaN` where none is set. */
export function widthsOf(target: GirthTarget): VertexWidth[] {
  const own = target.stroke.vertexWidths ?? [];
  return Array.from({ length: countPathAnchors(target.path) }, (_, i) => (isWidthSet(own[i]) ? own[i] : NaN));
}

/** An anchor of a path by flat index, and how far it sits from the drawn outline along its normal, joins included; null
 *  where the stroke draws nothing there or it was not asked about. */
export interface AnchorWidth {
  at: Point;
  normal: Point;
  /** Whether an entry of its own gives either edge a distance. */
  set: boolean;
  drawn: HalfWidths | null;
}

/** Each anchor of `path` as `target`'s stroke draws it with `widths`, measured where it is set and at `held`. */
export function anchorWidthsOf(
  target: GirthTarget, path: PolygonPath, widths: readonly VertexWidth[], held?: number,
): AnchorWidth[] {
  const stroke: Stroke = { ...target.stroke, width: target.fallback, vertexWidths: [...widths] };
  const normals = anchorNormals(path);
  const entries = anchorEntriesOf(path);
  const anchors = anchorPoints(path).map((at, i) => ({ at, normal: normals[i], set: entries[i].some((e) => isWidthSet(widths[e])) }));
  const asked: (AnchorNormal | null)[] = widths.map(() => null);
  anchors.forEach((anchor, i) => {
    if (anchor.set || i === held) asked[entries[i][0]] ??= anchor;
  });
  const drawn = strokeEdgesAtAnchors(path, stroke, asked);
  return anchors.map((anchor, i) => ({ ...anchor, drawn: anchor.set || i === held ? drawn[entries[i][0]] : null }));
}

/** The index of the set width point whose line across the stroke, as drawn, passes
 *  within `reach` of `(x, y)` on screen, nearest first, or -1. */
export function widthPointNear(target: GirthTarget, x: number, y: number, reach: GirthReach): number {
  const widths = widthsOf(target);
  if (!widths.some(isWidthSet)) return -1;
  let best = -1;
  let bestD = reach.px;
  anchorWidthsOf(target, target.path, widths).forEach(({ at: a, normal: n, drawn: sides }, i) => {
    if (!sides) return;
    // Measured on screen, where an uneven zoom moves which point of the line is nearest.
    const from = scaleDelta(a.x - n.x * sides.left - x, a.y - n.y * sides.left - y, reach.scale);
    const to = scaleDelta(a.x + n.x * sides.right - x, a.y + n.y * sides.right - y, reach.scale);
    const d = nearestOnSegment(0, 0, from.x, from.y, to.x, to.y).distance;
    if (d <= bestD) { bestD = d; best = i; }
  });
  return best;
}

/** Take hold of the width point `hit` names, inserting its anchor — the
 *  path's shape and the stroke's width there both kept — when it is new. */
export function gripAt(hit: GirthEdgeHit): GirthGrip | null {
  const { target, edge } = hit;
  const widths = widthsOf(target);
  // Only a nib edge-on to the path, which no width moves, has no factor to divide by.
  const factor = edge.factor > 0 ? edge.factor : 1;
  const base = { target, side: edge.side, factor };
  if (hit.index !== null) {
    const entries = anchorEntriesOf(target.path)[hit.index];
    const start = vertexHalfWidths(widths[entries[0]], target.fallback);
    const normal = sideNormal(anchorNormals(target.path)[hit.index], edge);
    return { ...base, normal, path: target.path, widths, index: hit.index, entries, at: hit.at, inserted: false, start };
  }
  let inserted = -1;
  const next = editAnchorSetTracked(target.path, (s) => {
    inserted = insertAnchorOnSegment(s, hit.place);
    return inserted !== -1;
  });
  if (!next || inserted < 0) return null;
  const made = widthBetween(widths, edge.segment, target.fallback);
  const start = vertexHalfWidths(made, target.fallback);
  const entries = anchorEntriesOf(next.path)[inserted];
  const normal = sideNormal(anchorNormals(next.path)[inserted], edge);
  return {
    ...base, normal, start, path: next.path, widths: widthsThrough(widths, target.path, next, entries, made), index: inserted, entries,
    at: anchorPoints(next.path)[inserted], inserted: true, origins: next.origins, segment: edge.segment,
  };
}

/** The entry an anchor inserted at `segment` takes from `widths`. */
const widthBetween = (widths: readonly VertexWidth[], { from, to, t }: StrokeEdgeSegment, fallback: number): VertexWidth =>
  blendVertexWidths(widths[from], widths[to], t, fallback);

/** `widths` of `before` carried onto the path `next` with an anchor inserted, `made` at the `entries` it holds. */
function widthsThrough(
  widths: readonly VertexWidth[], before: PolygonPath, next: { path: PolygonPath; origins: readonly (PointOrigin | null)[] },
  entries: readonly number[], made: VertexWidth,
): VertexWidth[] {
  return anchorOriginsOf(before, next.path, next.origins).map((from, e) => (entries.includes(e) ? made : from ? widths[from.a] : NaN));
}

/** The path's own normal at a width point, turned toward the grabbed edge. The
 *  hit's normal is the flattened chord's, which tilts off the curve's by up to
 *  half the turn the flattening allows. */
function sideNormal(normal: Point | undefined, edge: StrokeEdgeHit): Point {
  if (!normal) return { x: edge.nx, y: edge.ny };
  return normal.x * edge.nx + normal.y * edge.ny < 0 ? { x: -normal.x, y: -normal.y } : normal;
}

/** The grabbed edge's distance from the path after the pointer has moved
 *  `delta` along the grip's normal, as stored: never below zero. */
export function movedSide(grip: GirthGrip, delta: number): number {
  return Math.max(0, grip.start[grip.side] + delta / grip.factor);
}

/** `grip`'s widths once its grabbed edge sits `moved` from the path. */
export function draggedWidths(grip: GirthGrip, moved: number, oneSided: boolean): VertexWidth[] {
  const widths = [...grip.widths];
  for (const e of grip.entries) widths[e] = draggedWidth(grip, widths[e], moved, oneSided);
  return widths;
}

/** `entry` with both edges `moved` from the path, or with `oneSided` only the grabbed one, the other kept as
 *  stored, so one that takes the stroke's own width goes on taking it. */
function draggedWidth(grip: GirthGrip, entry: VertexWidth, moved: number, oneSided: boolean): VertexWidth {
  if (!oneSided) return 2 * moved;
  const kept = vertexHalfWidths(entry, NaN);
  if (grip.side === 'left') return Number.isNaN(kept.right) ? { left: moved, right: NaN } : vertexWidthFromSides(moved, kept.right);
  return Number.isNaN(kept.left) ? { left: NaN, right: moved } : vertexWidthFromSides(kept.left, moved);
}

/** The node's pose and data with `grip`'s geometry and `widths`, or null
 *  when the node cannot store the geometry. All-unset widths drop the list. */
export function storedWith(grip: GirthGrip, widths: readonly VertexWidth[]): { pose: unknown; data: unknown } | null {
  const { node, stroke } = grip.target;
  const shaped = grip.inserted ? withPath(grip.target, grip.path) : { pose: node.pose, data: node.data };
  if (!shaped) return null;
  const { skin: _skinIsGeometryBound, ...carried } = grip.inserted && grip.origins
    ? anchorDataPatch(node.data, grip.target.path, grip.path, grip.origins)
    : ({} as Record<string, unknown>);
  void _skinIsGeometryBound;
  const { vertexWidths: _old, ...rest } = (carried.stroke as Stroke | undefined) ?? stroke;
  void _old;
  const next: Stroke = widths.some(isWidthSet) ? { ...rest, vertexWidths: [...widths] } : rest;
  return { pose: shaped.pose, data: { ...(shaped.data as object), ...carried, stroke: next } };
}

/** Reads the stroke `grip` holds as the document stands now, a preview of the drag itself left out: the grip on it, so
 *  what else changed since the press is kept, or null while its node is gone, locked, or hidden, or its path is no
 *  longer the one pressed, whose anchors the grip names. The same grip while the node's data is unchanged. */
export function gripFollower(scene: AnyScene, grip: GirthGrip, scale: number): () => GirthGrip | null {
  const read = () => girthTargetOf(documentOf(scene), grip.target.id, scale);
  const pressed = read()?.path;
  let last = grip;
  // The scene writes a node in place, so it is the data that says whether the node changed.
  let data = grip.target.node.data;
  return () => {
    const now = read();
    if (!now || !pressed || !samePolygon(now.path, pressed)) return null;
    if (now.node.data !== data) {
      data = now.node.data;
      last = regripped(grip, now);
    }
    return last;
  };
}

/** `grip`, taken on the stroke `now` holds: its path where it was pressed, and `now`'s stroke, data, and other widths. */
function regripped(grip: GirthGrip, now: GirthTarget): GirthGrip {
  const was = grip.target;
  const target: GirthTarget = { ...now, path: was.path, shown: { ...now.shown, pose: was.shown.pose }, local: was.local };
  const widths = widthsOf(target);
  if (!grip.origins || !grip.segment) return { ...grip, target, widths };
  const made = widthBetween(widths, grip.segment, target.fallback);
  return { ...grip, target, widths: widthsThrough(widths, was.path, { path: grip.path, origins: grip.origins }, grip.entries, made) };
}
