/** Folding a node's pose up its parent chain to world, and back down. */

import { createPart } from '@weasel-js/registry';

/** Minimal adapter needed by `composeWorldPose` and friends — pose lookup plus parent walk. */
export interface PoseAdapter<TPose> {
  getPose(id: string): TPose;
  getParent(id: string): string | null;
  /** Whether `id`'s pose is a frame its children are expressed in. Absent
   *  means every node is one. A container whose pose derives from its children
   *  is not: its children share its frame, so the fold passes over it. */
  definesFrame?(id: string): boolean;
  /** The frame `id` gives its children, from `world`, the frame its own pose
   *  folds to. Absent means `world` itself. A view that scrolls a container's
   *  content answers the frame moved by that offset (`scrolledFrames`); the
   *  document's own readers and writers never carry it. */
  childFrame?(id: string, world: TPose, child?: string): TPose;
}

/** How far a container's content is scrolled, in the container's own axes:
 *  its children are shown at their stored poses moved by minus this. `z` is
 *  for a pose with a third axis, and a 2D composition ignores it. */
export interface ScrollOffset {
  readonly x: number;
  readonly y: number;
  readonly z?: number;
}

/**
 * What a container's pose does to its children under a `compose`: nothing,
 * an offset, or a whole frame. `'rigid'` is the frame: a container's rotation
 * and its `transform` both reach its children, and a child's `transform`
 * holds the skew or stretch its box and rotation cannot.
 */
export type PoseClosure = 'identity' | 'translation' | 'rigid';

/** Consumer's pose-composition strategy for hierarchical scenes. `compose`
 *  folds a child's pose (in parent's frame) up to the next frame; `decompose`
 *  is its inverse. A scene's default is `RIGID_POSE_COMPOSITION`.
 *
 *  A frame may be singular: a container scaled to nothing along an axis is a
 *  valid pose to store, and `compose` folds its children flat. Such a frame has
 *  no inverse, so `decompose` answers `null` for it, and for one too
 *  ill-conditioned for the local pose to compose back to `world`. A writer that
 *  promises to keep a node where it is shown refuses the whole edit then.
 *
 *  The engine calls `compose` and `decompose` detached, so neither may read `this`. */
export interface PoseComposition<TPose> {
  compose(parent: TPose, child: TPose): TPose;
  /** The local pose `child` with `compose(parent, child)` equal to `world`, or
   *  `null` when `parent` is a frame with no such inverse. */
  decompose(parent: TPose, world: TPose): TPose | null;
  closure: PoseClosure;
  /** `frame` with its content scrolled by `offset`: the frame a child composed
   *  under it lands where `compose(frame, child)` would put the child moved by
   *  minus `offset` in `frame`'s own axes. Absent, a container's content cannot
   *  be scrolled under this composition. */
  scroll?(frame: TPose, offset: ScrollOffset): TPose;
}

/** The absolute-pose strategy: every node stores its world pose, and a
 *  container groups its children without carrying them — a pose written to it
 *  moves nothing else, so an action moving a container writes each of its
 *  descendants too. For a scene whose poses have no frame to fold, such as one
 *  whose readers take every stored pose as world. */
export const IDENTITY_POSE_COMPOSITION: PoseComposition<never> = {
  compose: (_parent, child) => child,
  decompose: (_parent, world) => world,
  closure: 'identity',
};

/** Whether `composition` makes a container's pose a frame, so a stored pose
 *  is local to it. False for `IDENTITY_POSE_COMPOSITION`. */
export function composesFrames(composition: { closure: PoseClosure }): boolean {
  return composition.closure !== 'identity';
}

/** The containing frame's identity and world pose. The pose itself may be null. */
export interface WorldFrame<TPose> { id: string; world: TPose }

/** Compose a child using the frame it receives from its container. */
export function composeInFrame<TPose>(
  compose: (parent: TPose, child: TPose) => TPose,
  childFrame: PoseAdapter<TPose>['childFrame'],
  frameId: string, world: TPose, id: string, local: TPose,
): TPose {
  return compose(childFrame === undefined ? world : childFrame(frameId, world, id), local);
}

/**
 * Walk `id`'s parent chain and fold local poses into a world pose via
 * `compose`. Cycle-safe.
 *
 * `compose(parent, child)` interprets `child` as expressed *in `parent`'s
 * local frame* and returns the equivalent pose in the next frame up.
 */
export function composeWorldPose<TPose>(
  adapter: PoseAdapter<TPose>,
  id: string,
  compose: (parent: TPose, child: TPose) => TPose,
): TPose {
  const chain: string[] = [id];
  const seen = new Set<string>([id]);
  let cursor: string | null = adapter.getParent(id);
  while (cursor !== null) {
    if (seen.has(cursor)) break;
    seen.add(cursor);
    if (adapter.definesFrame?.(cursor) ?? true) chain.push(cursor);
    cursor = adapter.getParent(cursor);
  }
  // chain is [id, parent, grandparent, ..., root]; fold from the root down.
  let world = adapter.getPose(chain[chain.length - 1]);
  const childFrame = adapter.childFrame?.bind(adapter);
  for (let i = chain.length - 2; i >= 0; i--) {
    world = composeInFrame(compose, childFrame, chain[i + 1], world, chain[i], adapter.getPose(chain[i]));
  }
  return world;
}

/** World pose of the frame `id`'s children are expressed in: its own world
 *  pose, through the adapter's `childFrame` when it has one, when `id` is a
 *  frame; for an envelope, that of the nearest frame above it. An envelope
 *  under no frame holds its children in the root frame, which has no pose:
 *  ask {@link frameAtOrAbove} first where that can happen. */
export function composeChildFrame<TPose>(
  adapter: PoseAdapter<TPose>,
  id: string,
  compose: (parent: TPose, child: TPose) => TPose,
  child?: string,
): TPose {
  const frame = frameAtOrAbove(adapter, id) ?? id;
  return childFrameAt(adapter, frame, composeWorldPose(adapter, frame, compose), child);
}

/** The frame `id` gives its children when its own pose folds to `world`. */
export function childFrameAt<TPose>(adapter: PoseAdapter<TPose>, id: string, world: TPose, child?: string): TPose {
  if (adapter.childFrame === undefined || !(adapter.definesFrame?.(id) ?? true)) return world;
  return adapter.childFrame(id, world, child);
}

/**
 * Convert `worldPose` into a local pose expressed under `newParentId`'s
 * frame, so a reparented child keeps its visual world position.
 *
 * `decompose(parent, world)` returns the local pose `child` such that
 * `compose(parent, child) === world`. Pass `newParentId === null` for the
 * root frame; the function returns `worldPose` unchanged. `null` when the
 * frame is singular and no local pose keeps `worldPose`.
 */
export function rebaseLocalPose<TPose>(
  adapter: PoseAdapter<TPose>,
  worldPose: TPose,
  newParentId: string | null,
  compose: (parent: TPose, child: TPose) => TPose,
  decompose: (parent: TPose, world: TPose) => TPose | null,
  child?: string,
): TPose | null {
  const frame = frameAtOrAbove(adapter, newParentId);
  if (frame === null) return worldPose;
  return decompose(composeChildFrame(adapter, frame, compose, child), worldPose);
}

/** Whether a pose stored under `id` can keep any world place: false when the
 *  frame at or above it is singular (`PoseComposition.decompose`), so whatever
 *  is stored there draws flat. True for the root frame. */
export function frameInverts<TPose>(
  adapter: PoseAdapter<TPose>,
  id: string | null,
  composition: Pick<PoseComposition<TPose>, 'compose' | 'decompose'>,
): boolean {
  const frame = frameAtOrAbove(adapter, id);
  if (frame === null) return true;
  const world = composeChildFrame(adapter, frame, composition.compose);
  return composition.decompose(world, world) !== null;
}

/** The nearest node at or above `id` whose pose is a frame, or `null` for the
 *  root frame. Cycle-safe, like `composeWorldPose`. */
export function frameAtOrAbove<TPose>(
  adapter: PoseAdapter<TPose>,
  id: string | null,
): string | null {
  const seen = new Set<string>();
  let cursor = id;
  while (cursor !== null && !seen.has(cursor)) {
    if (adapter.definesFrame?.(cursor) ?? true) return cursor;
    seen.add(cursor);
    cursor = adapter.getParent(cursor);
  }
  return null;
}

type Compose = (parent: never, child: never) => unknown;
type Run = (parent: unknown, child: unknown) => unknown;
/** How often each pose object has been edited in place, by `markPoseEdited`. */
const edits = new WeakMap<object, number>();
/** How often `pose` has been edited in place, so a memo keyed on the object can tell an edit from no change. */
export const poseEditsOf = (pose: object): number => edits.get(pose) ?? 0;
const editsOf = poseEditsOf;
interface Composed { pose: unknown; parentEdits: number; childEdits: number }
const memoized = createPart((compose: Compose): Run => {
  const run = compose as Run;
  const byParent = new WeakMap<object, WeakMap<object, Composed>>();
  return (parent, child) => {
    if (typeof parent !== 'object' || parent === null || typeof child !== 'object' || child === null) {
      return run(parent, child);
    }
    let byChild = byParent.get(parent);
    if (byChild === undefined) {
      byChild = new WeakMap();
      byParent.set(parent, byChild);
    }
    const parentEdits = editsOf(parent);
    const childEdits = editsOf(child);
    const hit = byChild.get(child);
    if (hit !== undefined && hit.parentEdits === parentEdits && hit.childEdits === childEdits) return hit.pose;
    const pose = run(parent, child);
    byChild.set(child, { pose, parentEdits, childEdits });
    return pose;
  };
});

/** Tell every `memoizeCompose` memo that `pose` was changed in place, so a
 *  fold it took part in is composed afresh rather than answered stale. */
export function markPoseEdited(pose: unknown): void {
  if (typeof pose === 'object' && pose !== null) edits.set(pose, editsOf(pose) + 1);
}

/**
 * `compose`, answering the same object for the same parent and child objects,
 * one memo per `compose` however often it is asked for. A paint memo keys on
 * the pose it is handed, and an unchanged child under an unchanged frame must
 * keep its key from one walk to the next. A pose changed in place answers
 * afresh once `markPoseEdited` has been told of it.
 */
export function memoizeCompose<TPose>(
  compose: (parent: TPose, child: TPose) => TPose,
): (parent: TPose, child: TPose) => TPose {
  return memoized(compose as Compose) as (parent: TPose, child: TPose) => TPose;
}
