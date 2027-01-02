/**
 * What the path commands share: reading the selected path nodes, and writing
 * new geometry back into a node or into a copy of one. A node's geometry is
 * stored where it already lives (`storeEditablePath`); a shape generator, and
 * the data in `GEOMETRY_BOUND_DATA`, which no longer make it or name anchors
 * it no longer has, are dropped.
 */
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { countPathAnchors, transformPath, type PointOrigin, type PolygonPath } from '@weasel-js/geom';
import type { Node, Scene } from 'core/scene/types';
import type { Op } from '@weasel-js/history';
import { createSetPoseOp } from 'core/ops/setPose';
import { createSetDataOp } from 'core/ops/setData';
import { resolveEditablePathOf, storeEditablePath } from 'domains/paths/editablePath';
import { nodeShapesOf, type NodeShapes } from 'canvas/shapeTrait/nodeShapeRegistry';
import { documentFramesOf, drawnNodeOf, nodeFrameOf, shownIn } from 'domains/paths/nodeFrame';
import { withoutShapeGenerator } from 'domains/paths/shapeGenerator';
import { withoutGeometryBoundData } from 'domains/paths/pathEditExtension';
import { anchorDataPatch, withAnchorDataFitting, withoutAnchorData } from 'domains/paths/anchorData';
import { planeMatrix, planeToPlane, type PlaneMap } from 'core/viewport/parallax';
import { planeOf } from '../planes/planeInput';
import { withoutDerivation } from '../defaults/copySubtree';


/** A selected node with an editable polygon, and that polygon in world space. */
export interface PathNode {
  id: NodeId;
  /** The node as stored, its pose in its parent's frame. */
  node: Node<unknown, string, unknown>;
  /** The node with its world pose: what `path` is read from, and what a
   *  world-space edit is stored against. `node` itself at the root. */
  shown: Node<unknown, string, unknown>;
  path: PolygonPath;
  /** The path operation's coordinates back into this node's layer. */
  pathToLayer?(path: PolygonPath): PolygonPath;
  /** A world pose of `shown`'s kind as the pose `node` stores. */
  local(worldPose: unknown): unknown;
  /** The painters of the scene holding it, which `path` was read through and a store goes through too. */
  shapes?: NodeShapes;
}

const asStored = (pose: unknown): unknown => pose;

/** Expand group operands depth first, preserving each visible descendant once in operand order. */
export function pathOperandIds(scene: Scene<unknown, string, unknown>, ids: readonly string[]): NodeId[] {
  const visited = new Set<NodeId>();
  const leaves: NodeId[] = [];
  function visit(id: NodeId): void {
    if (visited.has(id)) return;
    visited.add(id);
    if (scene.get(id)?.kind !== 'group') {
      leaves.push(id);
      return;
    }
    for (const child of scene.childrenOf(id)) if (!scene.isHidden(child)) visit(child);
  }
  for (const id of ids) visit(id as NodeId);
  return leaves;
}

/** Whether a live derivation supplies the path or pose instead of the stored geometry. */
export function hasDerivedPathGeometry(node: Node<unknown, string, unknown>): boolean {
  return !!(node.derivePath || node.derivePose);
}

/** The operand leaves that hold an editable polygon, in operand order. In-place edits leave derived paths alone. */
export function operandPathNodes(deps: ActionDeps | undefined, edit?: 'in-place'): PathNode[] {
  const scene = deps?.scene as Scene<unknown, string, unknown> | undefined;
  if (!scene) return [];
  const ids = pathOperandIds(scene, deps?.operands?.get() ?? []);
  const nodes = pathNodesOf(scene, ids, undefined, edit);
  const first = nodes.at(0);
  if (!first || !deps?.view) return nodes;
  const plane = planeOf(deps.view, first.node.layer);
  return nodes.map((node) => node.node.layer === first.node.layer ? node : pathNodeInPlane(node, deps.view, plane));
}

/** Read a node's path in another plane and carry edits back to its own layer on write. */
export function pathNodeInPlane(node: PathNode, view: unknown, target: PlaneMap | null): PathNode {
  const source = planeOf(view, node.node.layer);
  const there = planeToPlane(source, target);
  if (!there) return node;
  const back = planeMatrix(planeToPlane(target, source)!);
  return {
    ...node,
    path: transformPath(node.path, planeMatrix(there)) as PolygonPath,
    pathToLayer: (path) => transformPath(path, back) as PolygonPath,
  };
}

/** The leaves among `ids` that hold an editable polygon, in the order given,
 *  but for one in a singular frame, where no edit can be stored back. Each is
 *  read as the document holds it, its pose (derived where it derives one),
 *  data and frame, no gesture's override included, since a command writes
 *  what it reads back. `shapeOf` stands in a node's pose and data, as an
 *  in-flight gesture would leave them, for its own. */
export function pathNodesOf(
  scene: Scene<unknown, string, unknown>,
  ids: readonly string[],
  shapeOf?: (id: string) => { pose: unknown; data: unknown } | undefined,
  edit?: 'in-place',
): PathNode[] {
  const out: PathNode[] = [];
  const shapes = nodeShapesOf(scene);
  let documentFrames: ReturnType<typeof documentFramesOf> | null = null;
  for (const id of ids) {
    const found = scene.get(id as NodeId);
    if (!found || found.kind !== 'mark' || (edit === 'in-place' && hasDerivedPathGeometry(found))) continue;
    const shape = shapeOf?.(id);
    const node = shape ? ({ ...found, pose: shape.pose, data: shape.data } as Node<unknown, string, unknown>) : found;
    const frame = shape ? nodeFrameOf(scene, node) : (documentFrames ??= documentFramesOf(scene))(node);
    if (frame?.inverts === false) continue;
    const shown = shownIn(frame, shape ? node : drawnNodeOf(scene, node, 'document'));
    const path = resolveEditablePathOf(shown, shapes);
    if (path) out.push({ id: id as NodeId, node, shown, path, local: frame ? frame.local : asStored, shapes });
  }
  return out;
}

/** Per path node, the last path `withPath` stored and what it made of it. A path node fixes its frame,
 *  so a parent moved under an unchanged scene node needs a fresh one. */
const lastStored = new WeakMap<object, { path: PolygonPath; shape: { pose: unknown; data: unknown } | null }>();

/** `target`'s node storing `worldPath` as plain geometry at its world pose:
 *  the shape `target.shown` takes, less per-anchor widths and colors that no longer
 *  line up with its anchors. Null when it holds no editable polygon. */
export function withShownPath(target: Pick<PathNode, 'shown' | 'shapes'>, worldPath: PolygonPath): { pose: unknown; data: unknown } | null {
  const stored = storeEditablePath(target.shown, worldPath, undefined, undefined, target.shapes);
  if (!stored) return null;
  const data = withoutGeometryBoundData(withoutShapeGenerator(stored.data));
  return { pose: stored.pose, data: withAnchorDataFitting(data, countPathAnchors(worldPath)) };
}

/** `target`'s node storing `worldPath` as plain geometry, in the node's own
 *  frame, or null when it holds no editable polygon. The same object while
 *  `target` and the path are, so a gesture previewing through it keeps its
 *  preview's identity between frames. */
export function withPath(target: PathNode, worldPath: PolygonPath): { pose: unknown; data: unknown } | null {
  const held = lastStored.get(target);
  if (held?.path === worldPath) return held.shape;
  const shown = withShownPath(target, target.pathToLayer?.(worldPath) ?? worldPath);
  const shape = shown ? { pose: target.local(shown.pose), data: shown.data } : null;
  lastStored.set(target, { path: worldPath, shape });
  return shape;
}

/** The ops that give `target` the geometry `worldPath`, labeled `label`, with `anchorData` (per-anchor
 *  fields carried through the edit) laid over its data. */
export function reshapeOps(target: PathNode, worldPath: PolygonPath, label: string, anchorData: Record<string, unknown> = {}): Op[] {
  const next = withPath(target, worldPath);
  if (!next) return [];
  const data = Object.keys(anchorData).length > 0 ? { ...(next.data as object), ...anchorData } : next.data;
  return reshapeTo(target.node, data === next.data ? next : { pose: next.pose, data }, label);
}

/** The ops taking `node` from what it is to `next`, labeled `label`. */
export function reshapeTo(node: Node<unknown, string, unknown>, next: { pose: unknown; data: unknown }, label: string): Op[] {
  const ops: Op[] = [];
  if (next.pose !== node.pose) ops.push(createSetPoseOp({ id: node.id, from: node.pose, to: next.pose, label }));
  if (next.data !== node.data) ops.push(createSetDataOp({ id: node.id, from: node.data, to: next.data, label }));
  return ops;
}

/** A copy of `target`'s node under a fresh id and the same parent, holding `worldPath`. With `origins`, where each
 *  point of `worldPath` lies on `target.path`, its per-anchor widths and colors are cut to it; without, it has none.
 *  The copy derives nothing: a pose or path `target` derives stays with `target`. */
export function pathCopy(
  scene: Scene<unknown, string, unknown>,
  target: PathNode,
  worldPath: PolygonPath,
  origins?: readonly (PointOrigin | null)[],
): Node<unknown, string, unknown> | null {
  const next = withPath(target, worldPath);
  if (!next) return null;
  let data = withoutAnchorData(next.data);
  if (origins) {
    const { skin: _skinIsGeometryBound, ...carried } = anchorDataPatch(target.node.data, target.path, worldPath, origins);
    if (Object.keys(carried).length > 0) data = { ...(data as object), ...carried };
  }
  // The copy holds geometry of its own: what the node derived it from would draw the whole of it again.
  return { ...withoutDerivation(target.node), id: scene.mintId(), pose: next.pose, data } as Node<unknown, string, unknown>;
}
