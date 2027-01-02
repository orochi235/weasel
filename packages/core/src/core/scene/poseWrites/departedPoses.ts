/**
 * Preview the stored pose writes of scene layouts against a staged tree, without editing the document.
 */
import type { ContainerBounds, LayoutStrategy } from '../../../layout/types';
import type { PoseDescriptor } from '../../geometry/poseDescriptor';
import type { AnyScene } from '../anyScene';
import { documentScene } from '../sessions/editingSession';
import { resolveLayoutFrame, resized, runLayoutPass, sceneLayoutSource, type LayoutPassSource, type ResolvedLayoutFrame } from '../layout/layoutPass';
import { slotIndex } from '../hierarchy/treeOrder';
import { SceneArrivalRefused } from '../layout/arrivals';
import { stagedArrivalWindow } from '../layout/stagedArrivalWindow';
import { projectLayoutSource } from '../layout/projectLayoutSource';
import { sameValue } from '../posing/sameValue';
import { asNodeId, type Node, type Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** The children leaving each container, by the container. */
export type Leaving = ReadonlyMap<NodeId, readonly NodeId[]>;

/** What the edit the children leave in writes besides, which the layouts find done. */
export interface DepartureEdit {
  /** The pose it stores each node at. */
  poses?: ReadonlyMap<NodeId, unknown>;
  /** The parent it puts each node under. */
  parents?: ReadonlyMap<NodeId, NodeId | null>;
}

/** What {@link departedPoses} answers. */
export interface DepartedPoses {
  /** The stored pose of every node the departure moves from where the edit has it: the children that stay, what each
   *  carries, and a container resized around them. */
  poses: ReadonlyMap<NodeId, unknown>;
  /** The containers those poses leave arranged: the ones left, and each one around or inside them that was arranged
   *  again for it. `ArrangeArgs.arranged` takes them. */
  arranged: readonly NodeId[];
}

type LayoutOf = (id: NodeId) => LayoutStrategy<unknown> | null;

const ownFrames = new WeakMap<object, ResolvedLayoutFrame<unknown>>();

/** Say how `scene` measures what its own layouts arrange, for {@link departedPoses} to measure them alike. */
export function registerOwnFrame(scene: object, frame: ResolvedLayoutFrame<unknown>): void {
  ownFrames.set(scene, frame);
}

export function ownLayoutFrame(scene: object): ResolvedLayoutFrame<unknown> | undefined {
  return ownFrames.get(documentScene(scene));
}

/** `descriptorOf` as a layout frame. */
function descriptorFrame(descriptorOf: (id: NodeId) => PoseDescriptor<unknown>): ResolvedLayoutFrame<unknown> {
  const boxOf = ({ x, y, width, height }: ContainerBounds): ContainerBounds => ({ x, y, width, height });
  return {
    bounds: (pose, id) => boxOf(descriptorOf(id).getBounds(pose)),
    remap: (pose, from, to, id) => descriptorOf(id).remapBounds(pose, from, to),
  };
}

/** The frame that measures a container declaring the layout asked for, and what is in it, as the scene's own pass
 *  does, and anything else by its descriptor. */
function departureFrame(
  scene: AnyScene,
  source: LayoutPassSource<unknown>,
  layoutOf: LayoutOf,
  byDescriptor: ResolvedLayoutFrame<unknown>,
): ResolvedLayoutFrame<unknown> {
  const own = ownLayoutFrame(scene);
  if (own === undefined) return byDescriptor;
  const chosen = new Map<NodeId, ResolvedLayoutFrame<unknown>>();
  const frameFor = (id: NodeId): ResolvedLayoutFrame<unknown> => {
    let frame = chosen.get(id);
    if (frame === undefined) {
      let at: NodeId | null = id;
      while (at !== null && layoutOf(at) === null) at = source.get(at)?.parent ?? null;
      frame = at !== null && scene.layoutOf(at) === layoutOf(at) ? own : byDescriptor;
      chosen.set(id, frame);
    }
    return frame;
  };
  return {
    bounds: (pose, id) => frameFor(id).bounds(pose, id),
    remap: (pose, from, to, id) => frameFor(id).remap(pose, from, to, id),
  };
}

/** `source` as `edit` leaves it, with `leaving` out of their containers. */
function editedSource(source: LayoutPassSource<unknown>, leaving: Leaving, { poses, parents }: DepartureEdit): LayoutPassSource<unknown> {
  const gone = new Set<NodeId>([...leaving.values()].flat());
  const joined = new Map<NodeId, NodeId[]>();
  const changed = new Set(leaving.keys());
  for (const [id, to] of parents ?? []) {
    const node = source.get(id);
    if (node === undefined || node.parent === to) continue;
    gone.add(id);
    if (node.parent !== null) changed.add(node.parent);
    if (to !== null) {
      changed.add(to);
      joined.set(to, [...joined.get(to) ?? [], id]);
    }
  }
  const children = new Map([...changed].map((id) => [
    id, [...source.childrenOf(id).filter((child) => !gone.has(child)), ...joined.get(id) ?? []],
  ]));
  const patches = new Map([...new Set([...children.keys(), ...poses?.keys() ?? [], ...parents?.keys() ?? []])].map((id) => {
    const list = children.get(id);
    return [id, {
      ...(poses?.has(id) ? { pose: poses.get(id) } : {}),
      ...(parents?.has(id) ? { parent: parents.get(id)! } : {}),
      ...(list === undefined ? {} : { children: list }),
    }];
  }));
  return projectLayoutSource(source, (id) => patches.get(id), (id) => children.get(id) ?? source.childrenOf(id));
}

/**
 * The poses the layouts `layoutOf` answers give what is left as `leaving` go, once the rest of the `edit` they leave
 * in is made. A container `layoutOf` answers `null` for is not arranged, though what is in it changed size. One that
 * declares the same layout is measured as the scene's own pass measures it, and any other by `descriptorOf`.
 * An `ops.arrange` op writing `poses` and naming `arranged` makes the departure whole, whoever's layouts they are.
 */
export function departedPoses(
  scene: Scene<unknown, string, unknown>, leaving: Leaving, layoutOf: (id: NodeId) => LayoutStrategy<unknown> | null, descriptorOf: (id: NodeId) => PoseDescriptor<unknown>, edit: DepartureEdit = {},
): DepartedPoses {
  const arranged = new Set<NodeId>();
  if (leaving.size === 0) return { poses: new Map(), arranged: [] };
  // What the edit moves was arranged where the document has it.
  const before = new Map<NodeId, unknown>();
  for (const id of edit.poses?.keys() ?? []) {
    const node = scene.get(id);
    if (node !== undefined) before.set(id, node.pose);
  }
  const source = editedSource(sceneLayoutSource(scene), leaving, edit);
  const poses = runLayoutPass(
    source, layoutOf, new Map(), new Set(leaving.keys()),
    departureFrame(scene, source, layoutOf, descriptorFrame(descriptorOf)), leaving, before, arranged,
  );
  // Only an arrival can refuse a pass, and nothing arrives in this one.
  return { poses: poses ?? new Map(), arranged: [...arranged] };
}

/** A prospective edit, in the order it would change the scene's tree. */
export interface LayoutPreviewEdit {
  /** New nodes with their stored poses, parents, and optional child indices. */
  inserts?: readonly (Node<unknown, string, unknown> & { index?: number })[];
  /** Existing nodes reparented in sequence, with optional destination child indices. */
  moves?: readonly { id: NodeId; parent: NodeId | null; index?: number }[];
  /** Every node removed by the edit, including cascaded removals. */
  removes?: readonly NodeId[];
  /** Authored stored poses written after the tree edit. */
  poses?: ReadonlyMap<NodeId, unknown>;
}

/** The scene's declared layouts' stored pose writes for an edit, or null if a layout refuses an arrival. */
export function previewLayoutEdit(scene: AnyScene, edit: LayoutPreviewEdit): ReadonlyMap<NodeId, unknown> | null {
  const source = sceneLayoutSource(scene);
  const frame = ownLayoutFrame(scene) ?? resolveLayoutFrame(undefined);
  const staged = new Map<NodeId, Node<unknown, string, unknown>>();
  const removed = new Set<NodeId>();
  const children = new Map<NodeId, NodeId[]>();
  const before = new Map<NodeId, unknown>();
  const get = (id: NodeId) => removed.has(id) ? undefined : staged.get(id) ?? source.node?.(id);
  const childrenOf = (id: NodeId) => children.get(id) ?? source.childrenOf(id);
  const projected = { ...source, get, node: get, childrenOf };
  const notes = stagedArrivalWindow(get, (arrivals, changed, departures) =>
    runLayoutPass(projected, (id) => get(id)?.layout ?? null, arrivals, changed, frame, departures, before));
  const mutableChildren = (id: NodeId): NodeId[] => {
    let ids = children.get(id);
    if (ids === undefined) children.set(id, ids = [...source.childrenOf(id)]);
    return ids;
  };
  const leave = (id: NodeId, parent: NodeId | null) => {
    if (parent === null || removed.has(parent)) return;
    const ids = mutableChildren(parent);
    const at = ids.indexOf(id);
    if (at >= 0) ids.splice(at, 1);
  };
  const join = (id: NodeId, parent: NodeId | null, index?: number) => {
    if (parent === null) return;
    const ids = mutableChildren(parent);
    ids.splice(slotIndex(index ?? Infinity, ids.length), 0, id);
  };
  for (const node of edit.inserts ?? []) {
    staged.set(node.id, node);
    join(node.id, node.parent, node.index);
    notes.noteArrival(node.id, node.parent, null);
  }
  for (const { id, parent, index } of edit.moves ?? []) {
    const node = get(id);
    if (node === undefined) continue;
    if (node.parent === parent && parent !== null) {
      const siblings = childrenOf(parent);
      if (siblings.indexOf(id) === slotIndex(index ?? Infinity, siblings.length - 1)) continue;
    }
    leave(id, node.parent);
    join(id, parent, index);
    staged.set(id, { ...node, parent });
    notes.noteArrival(id, parent, node.parent);
    notes.noteDeparture(id, node.parent, parent);
    notes.noteChange(node.parent);
  }
  for (const id of edit.removes ?? []) {
    const parent = get(id)?.parent ?? null;
    leave(id, parent);
    notes.noteDeparture(id, parent, null);
    removed.add(id);
  }
  for (const [id, pose] of edit.poses ?? []) {
    const node = get(id);
    if (node === undefined || sameValue(node.pose, pose)) continue;
    before.set(id, node.pose);
    if (node.layout !== undefined && resized(frame, id, node.pose, pose)) notes.noteChange(id);
    if (node.parent !== null && get(node.parent)?.layout !== undefined) notes.noteChange(node.parent);
    staged.set(id, { ...node, pose });
  }
  for (const [id, ids] of children) {
    const node = get(id);
    if (node !== undefined) staged.set(id, { ...node, children: ids });
  }
  try {
    return new Map(notes.settle().map(({ id, to }) => [asNodeId(id), to]));
  } catch (error) {
    if (error instanceof SceneArrivalRefused) return null;
    throw error;
  }
}
