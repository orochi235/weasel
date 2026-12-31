/**
 * World reads and local writes, paired, for the default actions.
 *
 * A container's pose defines a frame, so a node's stored pose is expressed in
 * its parent's. The geometry an action reasons about is world; every pose it
 * writes back through `setPose` or a pose op is local. An action that reads
 * world and writes world looks right for one gesture and drifts on the next,
 * because the stored pose is then read in the parent's frame again.
 *
 * Under `IDENTITY_POSE_COMPOSITION` local and world are the same value.
 *
 * A scene-backed frame reads world as the view shows it, a scrolled
 * container's content moved by its offset, and writes back through the same
 * fold, so a pose an action stores is the content position.
 */
import { boxFrameOf, type Affine } from '@weasel-js/geom';
import { definesFrame, effectivePose, type PoseSource } from 'core/scene/posing/effectivePose';
import { asNodeId, type Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { viewPoseAdapter, type ScrollSource } from 'core/scene/layout/scrollOffsets';
import { scenePoseAdapter } from 'core/scene/store/scenePoseAdapter';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import {
  childFrameAt,
  composeChildFrame,
  composeWorldPose,
  frameAtOrAbove,
  rebaseLocalPose,
  type PoseAdapter,
  type PoseComposition,
} from 'core/scene/posing/composePose';

/** The two directions an action needs, over one composition strategy. */
export interface PoseFrame<TPose> {
  /** The strategy in force. `closure` says what it can express exactly. */
  readonly pc: PoseComposition<TPose>;
  /** `id`'s pose in world coordinates, honoring an in-flight gesture override. */
  world(id: NodeId): TPose;
  /** The node whose frame `id` is stored in, or `null` for the root frame. */
  frame(id: NodeId): NodeId | null;
  /** World pose of the frame `id` is stored in, or `null` for the root frame:
   *  the container's `childFrame`, scrolled where the view scrolls it. */
  parentWorld(id: NodeId): TPose | null;
  /** The frame `id` gives its children when its own pose folds to `world`. */
  childFrame(id: NodeId, world: TPose): TPose;
  /** `worldPose` expressed in `id`'s own parent frame — what `setPose` stores.
   *  `null` when that frame is singular and no stored pose shows `worldPose`:
   *  the action refuses its whole edit then. */
  local(id: NodeId, worldPose: TPose): TPose | null;
  /** `worldPose` expressed under `parentId`'s frame. For a node about to be
   *  reparented, whose current parent is not the frame it will be stored in.
   *  `null` as `local` is. */
  localUnder(parentId: NodeId | null, worldPose: TPose): TPose | null;
}

/** Pair the two directions over an arbitrary pose adapter. */
export function poseFrame<TPose>(
  adapter: PoseAdapter<TPose>,
  pc: PoseComposition<TPose>,
): PoseFrame<TPose> {
  return {
    pc,
    world: (id) => composeWorldPose(adapter, id as string, pc.compose),
    frame: (id) => {
      const frame = frameAtOrAbove(adapter, adapter.getParent(id as string));
      return frame === null ? null : asNodeId(frame);
    },
    parentWorld: (id) => {
      const frame = frameAtOrAbove(adapter, adapter.getParent(id as string));
      return frame === null ? null : composeChildFrame(adapter, frame, pc.compose);
    },
    childFrame: (id, world) => childFrameAt(adapter, id as string, world),
    local: (id, worldPose) =>
      rebaseLocalPose(adapter, worldPose, adapter.getParent(id as string), pc.compose, pc.decompose),
    localUnder: (parentId, worldPose) =>
      rebaseLocalPose(adapter, worldPose, parentId as string | null, pc.compose, pc.decompose),
  };
}

/** The `poseFrame` a scene-backed action works in, over the scene's own
 *  composition, read and written through the view's scrolled frames. A source
 *  with no composition stores world poses: `IDENTITY_POSE_COMPOSITION`. */
export function scenePoseFrame(scene: PoseSource<unknown> & ScrollSource<unknown>, changed?: ReadonlyMap<string, unknown>): PoseFrame<unknown> {
  const { adapter, pc } = scenePoseReader(scene, changed);
  return poseFrame(adapter, pc);
}

/** `local`, a pose stored under `parentId` (`null`: the root frame), in world coordinates as {@link scenePoseFrame}
 *  reads them: the inverse of its `localUnder`. For a node not in the scene yet, as an insert previews one. */
export function sceneWorldUnder(scene: PoseSource<unknown> & ScrollSource<unknown>, parentId: NodeId | null, local: unknown): unknown {
  const { adapter, pc } = scenePoseReader(scene);
  const frame = parentId === null ? null : frameAtOrAbove(adapter, parentId as string);
  return frame === null ? local : pc.compose(composeChildFrame(adapter, frame, pc.compose), local);
}

function scenePoseReader(
  scene: PoseSource<unknown> & ScrollSource<unknown>,
  changed?: ReadonlyMap<string, unknown>,
): { adapter: PoseAdapter<unknown>; pc: PoseComposition<unknown> } {
  const pc = scene.composition ?? (IDENTITY_POSE_COMPOSITION as PoseComposition<unknown>);
  const source = scene;
  const adapter: PoseAdapter<unknown> = viewPoseAdapter(scene, {
    getPose: (id) => {
      if (changed?.has(id)) return changed.get(id);
      const node = scene.get(id as NodeId);
      return node === undefined ? { x: 0, y: 0, width: 0, height: 0 } : effectivePose(source, node);
    },
    getParent: (id) => scene.get(id as NodeId)?.parent ?? null,
    definesFrame: (id) => {
      const node = scene.get(id as NodeId);
      return node === undefined || definesFrame(node);
    },
  } as PoseAdapter<unknown>);
  return { adapter, pc };
}

/** Each node's box frame in world, `boxFrameOf` its world pose: where a
 *  container's children are laid out, and its own grid runs. `null` for a
 *  node missing from `scene` or whose pose is not a box. */
export function sceneBoxFrames(scene: Scene<unknown, string, unknown>): (id: string) => Affine | null {
  const frame = scenePoseFrame(scene);
  return (id) => (scene.get(id as NodeId) === undefined ? null : boxFrameOf(frame.world(id as NodeId)));
}

/** Which world a read sees: as shown — a gesture's in-flight pose, scrolled
 *  containers' content moved by their offsets — or as the document holds it. */
export type PoseReading = 'shown' | 'document';

/** A world-pose lookup over `scene`, folded up through every container frame
 *  under the scene's composition: to build once per pass and ask per node. */
export function worldPoses<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  reading: PoseReading = 'shown',
): (id: NodeId) => TPose {
  const untyped = scene as unknown as Scene<unknown, string, unknown>;
  if (reading === 'shown') {
    const frame = scenePoseFrame(untyped);
    return (id) => frame.world(id) as TPose;
  }
  const adapter = scenePoseAdapter(untyped);
  const compose = untyped.composition.compose;
  return (id) => composeWorldPose(adapter, id as string, compose) as TPose;
}

/** Where `id` is in world, read as `reading` says (`'shown'` by default), or
 *  `undefined` for a node not in `scene`. */
export function worldPoseOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: NodeId,
  reading: PoseReading = 'shown',
): TPose | undefined {
  return scene.get(id) === undefined ? undefined : worldPoses(scene, reading)(id);
}
