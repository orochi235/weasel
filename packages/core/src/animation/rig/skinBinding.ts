import { setOwn } from '@weasel-js/registry';
import {
  boundsOfPath, pathInWorld, remapPointValues,
  type GlMat3, type Path, type PathInWorldPose, type PointOrigin,
} from '@weasel-js/geom';
import type { PoseDescriptor } from '../../core/geometry/poseDescriptor';
import type { PoseOverride, PoseOverrides } from '../../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { skinPath, type Skin } from '@weasel-js/animator';
import type { RigFrames, RigNodeSource } from './rigFrames';

/** The part of a scene a rig's skins read and write. */
export interface SkinScene<TPose> extends RigNodeSource<TPose> {
  readonly overrides: PoseOverrides<TPose>;
  setPose(id: NodeId, pose: TPose): void;
  update(id: NodeId, patch: { data: never }): void;
}

/** Where a node's path is drawn, for a skin to bend: `null` for a node with none. The node's `pose` is given
 *  in the scene's space, whatever containers it is under. */
export type RestPath<TPose> = (node: { pose: TPose; data?: unknown }) => Path | null;

/** The path in a node's `data.path`, carried through its pose as `kit:path` paints it: in the scene's
 *  space for a pose given there, and in its container's frame for one as the node stores it. */
export function dataRestPath<TPose>(node: { pose: TPose; data?: unknown }): Path | null {
  const path = (node.data as { path?: Path } | null | undefined)?.path;
  return path ? pathInWorld(path, node.pose as PathInWorldPose) : null;
}

/** A node's `data` with `path` where its {@link RestPath} reads it. `path` is as `data.path` would hold it, drawn
 *  through the node's `pose`, which is the one stored beside it: in its container's frame, at the path's bounds. */
export type StorePath<TPose> = (node: { pose: TPose; data?: unknown }, path: Path) => unknown;

const dataStorePath: StorePath<unknown> = (node, path) => ({ ...(node.data as object), path });

/** What a bake stores a bent path through. Throws where the path is read from somewhere of the caller's own and
 *  nothing says how to write it back. */
export function storePathOf<TPose>(options: { restPath?: RestPath<TPose>; storePath?: StorePath<TPose> }): StorePath<TPose> {
  if (options.storePath) return options.storePath;
  if (options.restPath && options.restPath !== dataRestPath) {
    throw new Error('Rig.bake: a rig with its own `restPath` needs a `storePath` to write a bent path back.');
  }
  return dataStorePath;
}

/**
 * `skin` after an edit to the points of the path it weighs: `origins` says where each point
 * of the new path came from, as `editAnchorSetTracked` answers. A point the edit made takes
 * weights between those of the points it lies between, and a joint left weighing nothing is
 * dropped.
 */
export function remapSkin(skin: Skin, origins: readonly (PointOrigin | null)[]): Skin {
  const next: Record<string, number[]> = {};
  for (const joint of Object.keys(skin)) {
    const weights = remapPointValues(skin[joint], origins);
    if (weights.some((w) => w > 0)) setOwn(next, joint, weights);
  }
  return next;
}

/** A node a rig moves. */
export interface RigMember<TPose> {
  node: NodeId;
  /** What the node is shown with, its `pose` as the node stores it. */
  entry: PoseOverride<TPose>;
  /** The joints the node follows. */
  joints: readonly string[];
  /** Where the node goes, and its path if that bends, in the scene's space, with the joints at `world` and
   *  moved by `motions` since the bind pose. */
  at(world: ReadonlyMap<string, GlMat3>, motions: ReadonlyMap<string, GlMat3>): { pose: TPose; path?: Path };
}

/** Read each skinned node's rest path and ready an override for it. */
export function skinMembers<TPose>(
  scene: SkinScene<TPose>,
  frames: RigFrames<TPose>,
  skins: Readonly<Record<NodeId, Skin>>,
  restPath: RestPath<TPose>,
  descriptor: PoseDescriptor<TPose>,
): RigMember<TPose>[] {
  return (Object.entries(skins) as [NodeId, Skin][]).map(([id, skin]) => {
    const node = scene.get(id);
    if (!node) throw new Error(`bindRig: a skin names node "${id}", which the scene lacks.`);
    const restPose = frames.world(id);
    const rest = restPath({ ...node, pose: restPose });
    if (!rest) throw new Error(`bindRig: node "${id}" has no path to skin.`);
    return {
      node: id,
      entry: {},
      // Own keys: a weight the skin inherits counts for nothing.
      joints: Object.keys(skin),
      at(_world, motions) {
        const path = skinPath(rest, skin, motions);
        return { path, pose: descriptor.fromBounds(boundsOfPath(path), restPose) };
      },
    };
  });
}
