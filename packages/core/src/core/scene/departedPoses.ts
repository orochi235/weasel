/**
 * What layouts write when children leave their containers, asked without editing: the answer a drag shows before the
 * drop makes it, and the one the drop writes.
 */
import type { ContainerBounds, LayoutStrategy } from '../../layout/types';
import type { PoseDescriptor } from '../geometry/poseDescriptor';
import { documentScene } from './editingSession';
import { runLayoutPass, sceneLayoutSource, type LayoutPassSource, type ResolvedLayoutFrame } from './layoutPass';
import type { NodeId, Scene } from './types';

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

type AnyScene = Scene<unknown, string, unknown>;
type LayoutOf = (id: NodeId) => LayoutStrategy<unknown> | null;

const ownFrames = new WeakMap<object, ResolvedLayoutFrame<unknown>>();

/** Say how `scene` measures what its own layouts arrange, for {@link departedPoses} to measure them alike. */
export function registerOwnFrame(scene: object, frame: ResolvedLayoutFrame<unknown>): void {
  ownFrames.set(scene, frame);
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
function departureFrame(scene: AnyScene, layoutOf: LayoutOf, byDescriptor: ResolvedLayoutFrame<unknown>): ResolvedLayoutFrame<unknown> {
  const own = ownFrames.get(documentScene(scene));
  if (own === undefined) return byDescriptor;
  const chosen = new Map<NodeId, ResolvedLayoutFrame<unknown>>();
  const frameFor = (id: NodeId, pose: unknown): ResolvedLayoutFrame<unknown> => {
    let frame = chosen.get(id);
    if (frame === undefined) {
      let at: NodeId | null = id;
      while (at !== null && layoutOf(at) === null) at = scene.get(at)?.parent ?? null;
      frame = at !== null && scene.layoutOf(at) === layoutOf(at) && own.bounds(pose, id) !== null ? own : byDescriptor;
      chosen.set(id, frame);
    }
    return frame;
  };
  return {
    bounds: (pose, id) => frameFor(id, pose).bounds(pose, id),
    remap: (pose, from, to, id) => frameFor(id, pose).remap(pose, from, to, id),
  };
}

/** `source` as `edit` leaves it, with `leaving` out of their containers. */
function editedSource(source: LayoutPassSource<unknown>, leaving: Leaving, { poses, parents }: DepartureEdit): LayoutPassSource<unknown> {
  const gone = new Set<NodeId>([...leaving.values()].flat());
  const joined = new Map<NodeId, NodeId[]>();
  for (const [id, to] of parents ?? []) {
    const node = source.get(id);
    if (node === undefined || node.parent === to) continue;
    gone.add(id);
    if (to !== null) joined.set(to, [...joined.get(to) ?? [], id]);
  }
  // One object per node, since what a derived node reads is memoized on it.
  const staged = new Map<NodeId, unknown>();
  const edited = <T extends { pose: unknown; parent: NodeId | null }>(id: NodeId, node: T | undefined): T | undefined => {
    if (node === undefined || (poses?.has(id) !== true && parents?.has(id) !== true)) return node;
    if (!staged.has(id)) {
      staged.set(id, { ...node, pose: poses?.has(id) ? poses.get(id) : node.pose, parent: parents?.has(id) ? parents.get(id)! : node.parent });
    }
    return staged.get(id) as T;
  };
  return {
    ...source,
    get: (id) => edited(id, source.get(id)),
    node: (id) => edited(id, source.node?.(id)),
    childrenOf: (id) => [...source.childrenOf(id).filter((c) => !gone.has(c)), ...joined.get(id) ?? []],
  };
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
  const poses = runLayoutPass(
    editedSource(sceneLayoutSource(scene), leaving, edit), layoutOf, new Map(), new Set(leaving.keys()),
    departureFrame(scene, layoutOf, descriptorFrame(descriptorOf)), leaving, before, arranged,
  );
  // Only an arrival can refuse a pass, and nothing arrives in this one.
  return { poses: poses ?? new Map(), arranged: [...arranged] };
}
