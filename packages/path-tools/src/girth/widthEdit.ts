/**
 * What the Girth tool reads and writes: the stroke edge under a point, the
 * width point a press on it moves — inserting an anchor where the press falls
 * between two — and the per-vertex widths a drag leaves behind.
 */
import {
  anchorEntriesOf, anchorOriginsOf, countPathAnchors, editAnchorSetTracked, insertAnchorOnSegment, nearestOnSegment, nearestSegmentT, pathToAnchors, samePolygon, scaleDelta,
  type PointOrigin, type PolygonPath, type Point,
} from '@weasel-js/geom';
import {
  type HalfWidths, type Stroke, type VertexWidth, vertexHalfWidths, vertexWidthFromSides,
  resolveScreenLength,
} from '@weasel-js/paint';
import { nearestStrokeEdge, strokeEdgesAtAnchors, type AnchorNormal, type StrokeEdgeHit, type StrokeSide } from '@weasel-js/stroke';
import { anchorDataPatch, documentOf, pathNodesOf, withPath, type NodeId, type PathNode, type SceneNode, type AnyScene } from '@weasel-js/core';
import { anchorNormals, anchorPoints } from './girthPath';

/** A stroked path node and its centerline in world space. */
export interface GirthTarget extends PathNode {
  stroke: Stroke;
  /** The stroke's own width in world units: what an unset entry takes. */
  fallback: number;
}

/** A stroke edge found under a point, and the width point a press there
 *  moves: anchor `index`, or one inserted at `at` when `index` is null. */
export interface GirthEdgeHit {
  target: GirthTarget;
  edge: StrokeEdgeHit;
  index: number | null;
  at: Point;
}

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
  /** The edge taken hold of, and the unit normal it moves along. */
  side: StrokeSide;
  normal: Point;
  /** Each edge's distance from the path at the width point, before the drag. */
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
  if (node.kind !== 'mark' || node.derivePath || node.derivePose || scene.isLocked(node.id) || scene.isHidden(node.id)) return null;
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
  const edge = nearestStrokeEdge(target.path, target.stroke, x, y, { scale });
  if (!edge || screenLength(x - edge.outline.x, y - edge.outline.y, reach) > reach.px) return null;
  const found = { target, edge };
  const anchors = anchorPoints(target.path);
  // A cut corner's outline is that corner's anchor's: an anchor inserted there would shorten the sides it cuts.
  const { corner } = edge;
  const cut = corner === undefined ? -1 : anchorEntriesOf(target.path).findIndex((entries) => entries.includes(corner));
  if (cut >= 0) return { ...found, index: cut, at: anchors[cut] };
  let index: number | null = null;
  let bestD = reach.px;
  const [from, to] = subpathOf(target.path, edge);
  for (let i = from; i < to; i++) {
    const p = anchors[i];
    const d = screenLength(p.x - edge.x, p.y - edge.y, reach);
    if (d <= bestD) { bestD = d; index = i; }
  }
  return { ...found, index, at: index === null ? { x: edge.x, y: edge.y } : anchors[index] };
}

/** The flat anchor indices `[from, to)` of the subpath of `path` whose segment `point` lies nearest. */
function subpathOf(path: PolygonPath, point: Point): [number, number] {
  const set = pathToAnchors(path);
  const seg = nearestSegmentT(set.anchors, point.x, point.y, set.closed);
  if (!seg) return [0, set.anchors.flat().length];
  let from = 0;
  for (let s = 0; s < seg.sub; s++) from += set.anchors[s].length;
  return [from, from + set.anchors[seg.sub].length];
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
  const set = pathToAnchors(target.path);
  const seg = nearestSegmentT(set.anchors, edge.x, edge.y, set.closed);
  if (!seg) return null;
  let inserted = -1;
  const next = editAnchorSetTracked(target.path, (s) => {
    inserted = insertAnchorOnSegment(s, seg);
    return inserted !== -1;
  });
  if (!next || inserted < 0) return null;
  const start = { left: edge.left / factor, right: edge.right / factor };
  const entries = anchorEntriesOf(next.path)[inserted];
  const made = widths.some(isWidthSet) ? vertexWidthFromSides(start.left, start.right) : NaN;
  const normal = sideNormal(anchorNormals(next.path)[inserted], edge);
  return {
    ...base, normal, start, path: next.path, widths: widthsThrough(widths, target.path, next, entries, made), index: inserted, entries,
    at: anchorPoints(next.path)[inserted], inserted: true, origins: next.origins,
  };
}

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
  if (!grip.origins) return { ...grip, target, widths };
  const made = insertedWidth(grip, target, widths.some(isWidthSet));
  return { ...grip, target, widths: widthsThrough(widths, was.path, { path: grip.path, origins: grip.origins }, grip.entries, made) };
}

/** The width `target`'s stroke has where `grip` inserted its anchor, unset while no entry of it is (`anySet`). */
function insertedWidth(grip: GirthGrip, target: GirthTarget, anySet: boolean): VertexWidth {
  if (!anySet || !grip.origins) return NaN;
  const { vertexWidths } = target.stroke;
  const was = grip.target;
  if (vertexWidths === was.stroke.vertexWidths && target.fallback === was.fallback) return grip.widths[grip.entries[0]];
  const carried = anchorDataPatch({ stroke: { vertexWidths, width: target.fallback } }, was.path, grip.path, grip.origins);
  const { left, right } = vertexHalfWidths((carried.stroke as Stroke).vertexWidths?.[grip.entries[0]], target.fallback);
  return vertexWidthFromSides(left, right);
}
