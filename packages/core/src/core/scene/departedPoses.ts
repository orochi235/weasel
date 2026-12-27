/**
 * What layouts write when children leave their containers, asked without editing: the answer a drag shows before the
 * drop makes it.
 */
import type { ContainerBounds, LayoutStrategy } from '../../layout/types';
import type { PoseDescriptor } from '../geometry/poseDescriptor';
import { documentScene } from './editingSession';
import { runLayoutPass, sceneLayoutSource, type LayoutPassSource, type ResolvedLayoutFrame } from './layoutPass';
import type { NodeId, Scene } from './types';

/** The children leaving each container, by the container. */
export type Leaving = ReadonlyMap<NodeId, readonly NodeId[]>;

type AnyScene = Scene<unknown, string, unknown>;
type LayoutOf = (id: NodeId) => LayoutStrategy<unknown> | null;

/** How a scene runs its own layouts: the frame it measures with, and whether an edit runs them at all, which an
 *  installed arrival handler stops. */
interface OwnLayouts {
  frame: ResolvedLayoutFrame<unknown>;
  runs(): boolean;
}

const owned = new WeakMap<object, OwnLayouts>();

/** Say how `scene` runs its layouts, for {@link departedPoses} to run them alike. */
export function registerOwnLayouts(scene: object, own: OwnLayouts): void {
  owned.set(scene, own);
}

/** The pass an edit taking `leaving` out of their containers would end in. */
function departurePass(source: LayoutPassSource<unknown>, layoutOf: LayoutOf, frame: ResolvedLayoutFrame<unknown>, leaving: Leaving): ReadonlyMap<NodeId, unknown> {
  if (leaving.size === 0) return new Map();
  const gone = new Set<NodeId>([...leaving.values()].flat());
  const without: LayoutPassSource<unknown> = { ...source, childrenOf: (id) => source.childrenOf(id).filter((c) => !gone.has(c)) };
  // Only an arrival can refuse a pass, and nothing arrives in this one.
  return runLayoutPass(without, layoutOf, new Map(), new Set(leaving.keys()), frame, leaving) ?? new Map();
}

/** `descriptorOf` as a layout frame. */
function frameOf(descriptorOf: (id: NodeId) => PoseDescriptor<unknown>): ResolvedLayoutFrame<unknown> {
  const boxOf = ({ x, y, width, height }: ContainerBounds): ContainerBounds => ({ x, y, width, height });
  return {
    bounds: (pose, id) => boxOf(descriptorOf(id).getBounds(pose)),
    remap: (pose, from, to, id) => descriptorOf(id).remapBounds(pose, from, to),
  };
}

/** What {@link departedPoses} answers. */
export interface DepartedPoses {
  /** The stored pose of every node the departure moves: the children that stay, what each carries, and a container
   *  resized around them. */
  poses: ReadonlyMap<NodeId, unknown>;
  /** Those of `poses` the scene does not write itself when the children leave, for the edit taking them out to
   *  write: the layout asked for is not the one the container declares, or an arrival handler has the scene's place. */
  unwritten: ReadonlyMap<NodeId, unknown>;
}

/**
 * The poses the layouts `layoutOf` answers give what is left as `leaving` go; one it answers `null` for is not
 * arranged, though what is in it changed size. A container that declares the same
 * layout is arranged by the scene's own pass, so the poses are those the edit ends with; any other is arranged alike,
 * measured by `descriptorOf`.
 */
export function departedPoses(
  scene: AnyScene, leaving: Leaving, layoutOf: LayoutOf, descriptorOf: (id: NodeId) => PoseDescriptor<unknown>,
): DepartedPoses {
  const own = owned.get(documentScene(scene));
  const byScene = new Map<NodeId, readonly NodeId[]>();
  const byDrop = new Map<NodeId, readonly NodeId[]>();
  for (const [id, ids] of leaving) {
    const node = scene.get(id);
    if (node === undefined) continue;
    const arranges = own !== undefined && own.runs() && scene.layoutOf(id) === layoutOf(id) && own.frame.bounds(node.pose, id) !== null;
    (arranges ? byScene : byDrop).set(id, ids);
  }
  const source = sceneLayoutSource(scene);
  const unwritten = departurePass(source, layoutOf, frameOf(descriptorOf), byDrop);
  const written = own === undefined ? new Map<NodeId, unknown>() : departurePass(source, (id) => (layoutOf(id) === null ? null : scene.layoutOf(id)), own.frame, byScene);
  return { poses: new Map([...unwritten, ...written]), unwritten };
}
