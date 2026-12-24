/**
 * What the Girth tool reads and writes: the stroke edge under a point, the
 * width point a press on it moves — inserting an anchor where the press falls
 * between two — and the per-vertex widths a drag leaves behind.
 */
import {
  editAnchorSetTracked, insertAnchorOnSegment, nearestSegmentT, pathToAnchors, samePolygon, scaleDelta, strokeHitTest, type PointOrigin,
  type PolygonPath, type Point,
} from '@weasel-js/geom';
import {
  type HalfWidths, type Stroke, type VertexWidth, vertexHalfWidths, vertexWidthFromSides,
  resolveScreenLength,
} from '@weasel-js/paint';
import { nearestStrokeEdge, strokeEdgesAtAnchors, trimSpan, type StrokeEdgeHit, type StrokeSide } from '@weasel-js/stroke';
import { anchorDataPatch, documentOf, pathNodesOf, withPath, type NodeId, type PathNode, type SceneNode, type AnyScene } from '@weasel-js/core';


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
  /** One entry per anchor of `path`; `NaN` takes the stroke's own width. */
  widths: VertexWidth[];
  index: number;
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

export function anchorPoints(path: PolygonPath): Point[] {
  return pathToAnchors(path).anchors.flat().map((a) => ({ x: a.x, y: a.y }));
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

/** Screen px a hit's point on the flattening may sit from the trimmed outline and still count as on it. */
const ON_SPAN_PX = 1;

/** Whether the stretch of path under `edge` is one `target`'s trim leaves drawn. A dash's gaps count as drawn, as
 *  picking counts them. */
function drawnAt(target: GirthTarget, edge: StrokeEdgeHit, scale: number): boolean {
  if (!target.stroke.trim) return true;
  const span = trimSpan(target.path, target.stroke.trim);
  return span !== null && strokeHitTest(target.path, edge.x, edge.y, ON_SPAN_PX / (scale > 0 ? scale : 1), { span });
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
  if (!edge || screenLength(x - edge.outline.x, y - edge.outline.y, reach) > reach.px || !drawnAt(target, edge, scale)) return null;
  const found = { target, edge };
  const anchors = anchorPoints(target.path);
  // A cut corner's outline is that corner's anchor's: an anchor inserted there would shorten the sides it cuts.
  if (edge.corner !== undefined && anchors[edge.corner]) return { ...found, index: edge.corner, at: anchors[edge.corner] };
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

/** `target`'s per-vertex widths, one per anchor; `NaN` where none is set. */
export function widthsOf(target: GirthTarget, count: number): VertexWidth[] {
  const own = target.stroke.vertexWidths ?? [];
  return Array.from({ length: count }, (_, i) => (isWidthSet(own[i]) ? own[i] : NaN));
}

/** Each anchor's unit normal toward its right edge, from the directions the
 *  path leaves and enters it by. */
export function anchorNormals(path: PolygonPath): Point[] {
  const set = pathToAnchors(path);
  return set.anchors.flatMap((sub, s) => sub.map((a, i) => {
    const closed = set.closed?.[s] ?? false;
    const next = sub[i + 1] ?? (closed ? sub[0] : undefined);
    const prev = sub[i - 1] ?? (closed ? sub[sub.length - 1] : undefined);
    let tx = 0, ty = 0;
    // A segment's tangent at its end runs toward its first control point that is not on the end: a retracted
    // handle leaves it to the far one, and then to the far anchor.
    for (const [sign, points] of [[1, next && [a.outHandle, next.inHandle, next]], [-1, prev && [a.inHandle, prev.outHandle, prev]]] as const) {
      const p = points?.find((q) => q && Math.hypot(q.x - a.x, q.y - a.y) > 0);
      if (!p) continue;
      const len = Math.hypot(p.x - a.x, p.y - a.y);
      tx += sign * (p.x - a.x) / len;
      ty += sign * (p.y - a.y) / len;
    }
    const len = Math.hypot(tx, ty);
    return len > 0 ? { x: -ty / len, y: tx / len } : { x: 0, y: 1 };
  }));
}

/** How far each anchor of `path` sits from the outline `target`'s stroke draws with `widths`, along its normal, joins
 *  included; null where the stroke draws nothing there, and at each anchor `wanted` passes over. */
export function outlineAt(
  target: GirthTarget, path: PolygonPath, widths: readonly VertexWidth[], wanted: (index: number) => boolean,
): (HalfWidths | null)[] {
  const stroke: Stroke = { ...target.stroke, width: target.fallback, vertexWidths: [...widths] };
  const normals = anchorNormals(path);
  return strokeEdgesAtAnchors(path, stroke, anchorPoints(path).map((at, i) => (wanted(i) ? { at, normal: normals[i] } : null)));
}

/** {@link outlineAt} at each set width point. */
export function drawnWidthsOf(target: GirthTarget, path: PolygonPath, widths: readonly VertexWidth[]): (HalfWidths | null)[] {
  return outlineAt(target, path, widths, (i) => isWidthSet(widths[i]));
}

/** The index of the set width point whose line across the stroke, as drawn, passes
 *  within `reach` of `(x, y)` on screen, nearest first, or -1. */
export function widthPointNear(target: GirthTarget, x: number, y: number, reach: GirthReach): number {
  const anchors = anchorPoints(target.path);
  const normals = anchorNormals(target.path);
  const drawn = drawnWidthsOf(target, target.path, widthsOf(target, anchors.length));
  let best = -1;
  let bestD = reach.px;
  anchors.forEach((a, i) => {
    const sides = drawn[i];
    if (!sides) return;
    const n = normals[i];
    // Along the normal, clamped to the line from the left edge to the right.
    const along = Math.min(sides.right, Math.max(-sides.left, (x - a.x) * n.x + (y - a.y) * n.y));
    const d = screenLength(x - (a.x + n.x * along), y - (a.y + n.y * along), reach);
    if (d <= bestD) { bestD = d; best = i; }
  });
  return best;
}

/** Take hold of the width point `hit` names, inserting its anchor — the
 *  path's shape and the stroke's width there both kept — when it is new. */
export function gripAt(hit: GirthEdgeHit): GirthGrip | null {
  const { target, edge } = hit;
  const count = anchorPoints(target.path).length;
  const widths = widthsOf(target, count);
  // Only a nib edge-on to the path, which no width moves, has no factor to divide by.
  const factor = edge.factor > 0 ? edge.factor : 1;
  const base = { target, side: edge.side, factor };
  if (hit.index !== null) {
    const start = vertexHalfWidths(widths[hit.index], target.fallback);
    const normal = sideNormal(anchorNormals(target.path)[hit.index], edge);
    return { ...base, normal, path: target.path, widths, index: hit.index, at: hit.at, inserted: false, start };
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
  widths.splice(inserted, 0, widths.some(isWidthSet) ? vertexWidthFromSides(start.left, start.right) : NaN);
  const normal = sideNormal(anchorNormals(next.path)[inserted], edge);
  return {
    ...base, normal, path: next.path, widths, index: inserted, at: anchorPoints(next.path)[inserted], inserted: true, start,
    origins: next.origins,
  };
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

/** The width point's entry once its grabbed edge sits `moved` from the path:
 *  both edges there, or with `oneSided` only the grabbed one, the other kept as
 *  stored, so one that takes the stroke's own width goes on taking it. */
export function draggedWidth(grip: GirthGrip, moved: number, oneSided: boolean): VertexWidth {
  if (!oneSided) return 2 * moved;
  const kept = vertexHalfWidths(grip.widths[grip.index], NaN);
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
  const widths = widthsOf(target, anchorPoints(was.path).length);
  if (grip.inserted) widths.splice(grip.index, 0, insertedWidth(grip, target, widths.some(isWidthSet)));
  return { ...grip, target, widths };
}

/** The width `target`'s stroke has where `grip` inserted its anchor, unset while no entry of it is (`anySet`). */
function insertedWidth(grip: GirthGrip, target: GirthTarget, anySet: boolean): VertexWidth {
  if (!anySet || !grip.origins) return NaN;
  const { vertexWidths } = target.stroke;
  const was = grip.target;
  if (vertexWidths === was.stroke.vertexWidths && target.fallback === was.fallback) return grip.widths[grip.index];
  const carried = anchorDataPatch({ stroke: { vertexWidths, width: target.fallback } }, was.path, grip.path, grip.origins);
  const { left, right } = vertexHalfWidths((carried.stroke as Stroke).vertexWidths?.[grip.index], target.fallback);
  return vertexWidthFromSides(left, right);
}
