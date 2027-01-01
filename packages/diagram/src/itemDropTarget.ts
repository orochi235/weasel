/**
 * Where an item carried in from outside the canvas would land: the shape or
 * container under the pointer, the container that would hold it, and its
 * place among that container's members.
 */
import {
  nodeOutline, nodeGates, scenePoseFrame, shownClipsAbove, targetTransformOf, worldToLocal, type CanDropIntoDep,
  type RectPose, type Scene,
} from '@weasel-js/core';
import type { NodeId, OngoingOverlay } from '@weasel-js/routing';
import { localToWorld, targetCorners } from '@weasel-js/core/engine';
import {
  asPolygonPath, flatSubpaths, pathContainsPoint, rectContainsPoint, type FramedRect as Bounds, type Point as Vec2,
} from '@weasel-js/geom';
import { nearestGap } from '@weasel-js/ui-input';
import { diagramDropAt, type DiagramDrop } from './containers/canDropInto';
import { diagramContainerOf } from './containers/trait';
import type { DiagramSceneData } from './dataTypes';
import { reorderFrame } from './reorderFrame';
import { diagramClusterOf } from './clusterBox';
import { diagramEdgeOf } from './edgeTrait';
import { diagramLabelOf } from './labelTrait';
import { outlinePath } from './outline';
import { outlineContextOf } from './outlineContext';
import { diagramNodeOf } from './trait';
import { slotsAlong, type ReorderGap } from './reorder';
import { membersOf, orderAlong } from './reorderModel';

/** Where a carried item is over. */
export interface ItemDropTarget {
  /** The shape or the container under the pointer, its header included, or
   *  the lane around it; `null` for the bare canvas. */
  target: string | null;
  /** The container or lane that would hold it: the innermost one whose body,
   *  below any header, holds the pointer and admits the item. So over a
   *  container's header this is not the target but the one around it.
   *  `null` at the top level. */
  container: string | null;
  /** Its place among `container`'s members, as they stand along the
   *  container's `reorder` axis, else in reading order: top to bottom, then
   *  left to right. `null` with no container. */
  index: number | null;
  /** The pointer, in world units. */
  at: Vec2;
}

type DiagramScene = Scene<DiagramSceneData, 'main', RectPose>;

/** A container's members as they stand, and the gap the pointer is nearest along `axis`, or by reading order. */
function placeAmong(scene: DiagramScene, container: string, point: Vec2): { index: number; gap: ReorderGap | null } {
  const axis = diagramContainerOf(scene.get(container as never)!)?.reorder;
  const { transform, boundsOf } = reorderFrame(scene, container);
  const at = transform === undefined ? point : worldToLocal(transform, point.x, point.y);
  if (at === null) return { index: 0, gap: null };
  const boxed = membersOf(scene as never, container).flatMap((id) => {
    const bounds = boundsOf(id);
    return bounds === null ? [] : [{ id, bounds }];
  });
  if (axis === undefined) {
    // Past the last member in reading order the pointer is past, so the place is always a prefix of that order.
    const past = (b: Bounds) => at.y > b.y + b.height || (at.y >= b.y && at.x > b.x + b.width / 2);
    const read = [...boxed].sort((p, q) => p.bounds.y - q.bounds.y || p.bounds.x - q.bounds.x);
    let index = 0;
    read.forEach((m, i) => { if (past(m.bounds)) index = i + 1; });
    return { index, gap: null };
  }
  const slots = slotsAlong(axis, orderAlong(axis, boxed));
  const gap = slots.gaps[nearestGap(slots.gaps.map((g) => g.a[axis]), at[axis])] ?? null;
  if (gap === null || transform === undefined) return { index: gap?.index ?? 0, gap };
  return { index: gap.index, gap: { index: gap.index, a: localToWorld(transform, gap.a.x, gap.a.y), b: localToWorld(transform, gap.b.x, gap.b.y) } };
}

/** The topmost diagram body at the pointer, including headers and locked bodies. */
function itemBodyAt(scene: DiagramScene, at: Vec2): string | null {
  const frame = scenePoseFrame(scene);
  const { hidden } = nodeGates(scene);
  const clipsAbove = shownClipsAbove(scene as never, (id) => frame.world(id));
  let hit: string | null = null;
  for (const node of scene.renderOrderNodes()) {
    if (hidden(node.id) || diagramEdgeOf(node) !== null || diagramLabelOf(node) !== null || diagramClusterOf(node) !== null) continue;
    const trait = diagramNodeOf(node);
    const region = diagramContainerOf(node);
    if (region === null && (trait === null || trait.cluster !== undefined)) continue;
    const box = frame.world(node.id) as RectPose;
    const point = worldToLocal(targetTransformOf(box), at.x, at.y);
    if (point === null) continue;
    const inside = region !== null || trait?.outline === undefined
      ? rectContainsPoint(box, point.x, point.y)
      : pathContainsPoint(outlinePath(trait.outline, box, outlineContextOf(trait)), point.x, point.y);
    if (inside && clipsAbove(node.id).every((clip) => pathContainsPoint(clip, at.x, at.y))) hit = node.id;
  }
  return hit;
}

const refused = (target: string | null, at: Vec2, refuse: string) =>
  ({ target, container: null, index: null, at, gap: null, refuse });

/**
 * What `at` is over, and the insertion bar to draw there in a reorderable container. Given `landing`, the
 * container it names is the whole answer: the target and the holder both, at no place among its members and with
 * no bar, for an item the host places by a rule of its own. With `refuse`, `container` turned the item away for that
 * reason: it is the target, and holds nothing.
 */
export function itemDropTargetAt(
  scene: DiagramScene,
  at: Vec2,
  landing?: (at: Vec2) => string | null | DiagramDrop,
  canDropInto?: CanDropIntoDep,
): ItemDropTarget & { gap: ReorderGap | null; refuse?: string } {
  const point = { x: at.x, y: at.y };
  if (landing !== undefined) {
    const into = landing(point);
    const drop: DiagramDrop = typeof into === 'object' && into !== null ? into : { container: into };
    if (drop.refuse !== undefined) return refused(drop.container, point, drop.refuse);
    return { target: drop.container, container: drop.container, index: null, at: point, gap: null };
  }
  const { container, refuse } = diagramDropAt(scene, point, null, canDropInto);
  if (refuse !== undefined) return refused(container, point, refuse);
  const target = itemBodyAt(scene, point);
  const place = container === null ? null : placeAmong(scene, container, point);
  return { target, container, index: place?.index ?? null, at: point, gap: place?.gap ?? null };
}

/** How closely a drop outline follows a curve, in world units. */
const OUTLINE_TOLERANCE = 0.5;

/** The outline of `id` as closed runs: its shape's, or a container's box. */
export function outlineOf(scene: DiagramScene, id: string, role: string): OngoingOverlay[] {
  const node = scene.get(id as NodeId);
  if (node === undefined) return [];
  const pose = scenePoseFrame(scene).world(node.id) as RectPose;
  const shape = diagramContainerOf(node) !== null ? null : nodeOutline(node as never, pose);
  if (shape !== null) {
    return flatSubpaths(asPolygonPath(shape), OUTLINE_TOLERANCE).closed.map((run) => {
      const points: Vec2[] = [];
      for (let i = 0; i + 1 < run.length; i += 2) points.push({ x: run[i], y: run[i + 1] });
      return { kind: 'polyline', points: [...points, points[0]], role };
    });
  }
  const points = targetCorners(pose, targetTransformOf(pose));
  return [{ kind: 'polyline', points: [...points, points[0]!], role }];
}
