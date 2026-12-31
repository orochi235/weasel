import { getOwn, setOwn, sameList } from '@weasel-js/registry';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { boxFrameOf, invert, mat3, multiply, transformPoint, translate, type Affine } from '@weasel-js/geom';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { framedBounds, type PoseDescriptor } from '../../core/geometry/poseDescriptor';
import type { NodeId } from '../../core/scene/types';
import { samePoseValue } from '../../core/scene/poseWrites/poseSnapshot';
import type { BindRigOptions, Rig, RigScene } from './bindRig';
import type { Skin } from '@weasel-js/animator';
import type { Skeleton } from '@weasel-js/animator';
import { bakeSeat, resetSeat } from './rigSeat';
import { useRigSeat, useSeatedRig } from './useRig';
import { rigFrames, type RigNodeSource } from './rigFrames';
import { dataRestPath, type RestPath } from './skinBinding';

/** What a rig reads from node data: a `skeleton` on the node that is the rig, and on the nodes
 *  under it a `skin` for a path that bends or a `joint` for a node that rides one whole. */
export interface RigNodeData {
  /** Root joints relative to the node's pose (its box's top-left corner, turned as the node is); the rest
   *  relative to their parents. Kept with no `frame`: {@link placeSkeleton} gives it one. */
  skeleton?: Skeleton;
  skin?: Skin;
  joint?: string;
}

/** Weights to bind in place of the document's, and word of when they change. `@weasel-js/rig`'s
 *  `RigEditState` is one: it holds what a stroke of the weight tool has painted and not yet written. */
export interface PaintedSkins {
  /** By node. A new map whenever the weights change. */
  painted(): ReadonlyMap<NodeId, Skin>;
  listen(fn: () => void): () => void;
}

/** The skeleton, bindings, and skins a rig node declares, as `bindRig` takes them. */
export interface RigNodeParts {
  skeleton: Skeleton;
  bindings: Record<string, NodeId[]>;
  skins: Record<NodeId, Skin>;
}

interface Reading extends RigNodeParts {
  scene: unknown;
  node: NodeId;
  /** What the parts were read from: every node, its container, and its data, to tell when they are stale. */
  refs: unknown[];
  /** What was resolved from elsewhere to read them, compared by content since each reading makes it anew: the
   *  rig node's pose and each member's in the scene's space, and each path a custom `restPath` answered. */
  resolved: unknown[];
  /** Each node under the rig that names a joint the skeleton lacks, and the joint: left out. */
  dangling: string[];
  /** Each node under the rig with a skin and no path for it to bend: left out. */
  pathless: string[];
}

/** `skin` with only the joints in `names`, and the ones it weighed that are not. */
function skinOn(skin: Skin, names: ReadonlySet<string>): { kept: Skin; lost: string[] } {
  const lost = Object.keys(skin).filter((joint) => !names.has(joint));
  if (lost.length === 0) return { kept: skin, lost };
  const kept: Skin = {};
  for (const joint of Object.keys(skin)) if (names.has(joint)) setOwn(kept, joint, skin[joint]);
  return { kept, lost };
}

type Bind = Skeleton['joints'][number]['bind'];

/** `bind` carried through `m`: its origin exactly, and its axes as near as a turn and two scales come, keeping the
 *  sign of its `scaleX`. */
function carryBind(bind: Bind, m: Affine): Bind {
  const { rotation, scaleX, scaleY } = bind;
  const cos = Math.cos(rotation), sin = Math.sin(rotation);
  const a = m[0] * cos * scaleX + m[2] * sin * scaleX;
  const b = m[1] * cos * scaleX + m[3] * sin * scaleX;
  const c = -m[0] * sin * scaleY + m[2] * cos * scaleY;
  const d = -m[1] * sin * scaleY + m[3] * cos * scaleY;
  const sign = scaleX < 0 ? -1 : 1;
  const sx = sign * Math.hypot(a, b);
  const turned = Math.atan2(sign * b, sign * a) - rotation;
  const [x, y] = transformPoint(m, bind.x, bind.y);
  return {
    x, y,
    rotation: rotation + Math.atan2(Math.sin(turned), Math.cos(turned)),
    scaleX: sx,
    scaleY: sx === 0 ? scaleY : (a * d - b * c) / sx,
  };
}

/** The frame a rig node at `pose` keeps its root joints in: its box's, from the top-left corner, as it is drawn. */
function rigFrameOf<TPose>(pose: TPose, descriptor: PoseDescriptor<TPose>): Affine {
  const box = framedBounds(pose, descriptor);
  return boxFrameOf(box) ?? translate(box.x, box.y);
}

/**
 * A skeleton as a rig node's data keeps it, moved to where `pose`, the node's, puts it, in the space that pose is in
 * (`worldPoseOf(scene, id, 'document')` for the scene's). Its joints are left as they are, and its `frame` says where
 * its roots are: offset from the pose box's top-left corner and turned, scaled, skewed, and mirrored as the node is
 * drawn. So a pose's delta on a root joint moves it along the node's axes.
 */
export function placeSkeleton<TPose>(
  skeleton: Skeleton,
  pose: TPose,
  descriptor: PoseDescriptor<TPose> = AUTO_POSE_DESCRIPTOR as PoseDescriptor<TPose>,
): Skeleton {
  const at = mat3.fromAffine(rigFrameOf(pose, descriptor));
  return { ...skeleton, frame: skeleton.frame ? mat3.multiply(at, skeleton.frame) : at };
}

/** The inverse of {@link placeSkeleton}: a skeleton in the space `pose` is in, as the node at
 *  `pose` would keep it in its data, with no `frame`. One placed by another pose, or by none, has its
 *  roots carried over as near as a joint's turn and scales come. */
export function unplaceSkeleton<TPose>(
  skeleton: Skeleton,
  pose: TPose,
  descriptor: PoseDescriptor<TPose> = AUTO_POSE_DESCRIPTOR as PoseDescriptor<TPose>,
): Skeleton {
  const at = rigFrameOf(pose, descriptor);
  const { frame, ...own } = skeleton;
  if (frame && sameList(mat3.toAffine(frame), at)) return own;
  const { x, y } = descriptor.getBounds(pose);
  const back = invert(at) ?? translate(-x, -y);
  const by = frame ? multiply(back, mat3.toAffine(frame)) : back;
  return {
    ...own,
    joints: own.joints.map((joint) => (joint.parent == null ? { ...joint, bind: carryBind(joint.bind, by) } : joint)),
  };
}

/** The nodes rig `id` binds, depth first: every node under it, except what is under a node with a
 *  `skeleton` of its own, which is that rig's. */
export function rigMembersOf(scene: Pick<RigNodeSource<unknown>, 'get' | 'childrenOf'>, id: NodeId): NodeId[] {
  const out: NodeId[] = [];
  const walk = (parent: NodeId): void => {
    for (const child of scene.childrenOf(parent)) {
      const node = scene.get(child);
      if (!node) continue;
      out.push(child);
      if (!(node.data as RigNodeData | null | undefined)?.skeleton) walk(child);
    }
  };
  walk(id);
  return out;
}

const UNPAINTED: ReadonlyMap<NodeId, Skin> = new Map();
const noWord = (): (() => void) => () => {};
const unpainted = (): ReadonlyMap<NodeId, Skin> => UNPAINTED;

function read<TPose>(
  scene: RigNodeSource<TPose>,
  id: NodeId,
  descriptor: PoseDescriptor<TPose>,
  painted: ReadonlyMap<NodeId, Skin> = UNPAINTED,
  restPath?: RestPath<TPose>,
): Reading {
  const node = scene.get(id);
  if (!node) throw new Error(`rigFromNode: the rig is node "${id}", which the scene lacks.`);
  const local = (node.data as RigNodeData | null | undefined)?.skeleton;
  if (!local) throw new Error(`rigFromNode: node "${id}" has no skeleton in its data.`);

  const frames = rigFrames(scene);
  const at = frames.world(id);
  const skeleton = placeSkeleton(local, at, descriptor);

  const names = new Set(skeleton.joints.map((joint) => joint.name));
  const out: Reading = {
    scene, node: id, skeleton, bindings: {}, skins: {}, refs: [scene, id, descriptor, restPath, node.data], resolved: [at], dangling: [], pathless: [],
  };
  for (const child of rigMembersOf(scene, id)) {
    const n = scene.get(child)!;
    const data = n.data as RigNodeData | null | undefined;
    const skin = painted.get(child) ?? data?.skin;
    const pose = frames.world(child);
    const path = skin && restPath?.({ ...n, pose });
    out.refs.push(child, n.parent, n.data, skin);
    out.resolved.push(pose);
    // The default reader's path follows from the pose and the data.
    if (restPath !== dataRestPath) out.resolved.push(path);
    if (skin && restPath && !path) {
      out.pathless.push(child);
    } else if (skin) {
      // A joint renamed or removed from the skeleton, with the document still naming it.
      const { kept, lost } = skinOn(skin, names);
      for (const joint of lost) out.dangling.push(`${child} (skin) → ${joint}`);
      setOwn(out.skins, child, kept);
    } else if (data?.joint !== undefined && !names.has(data.joint)) {
      out.dangling.push(`${child} → ${data.joint}`);
    } else if (data?.joint !== undefined) {
      const bound = getOwn(out.bindings, data.joint);
      if (bound) bound.push(child);
      else setOwn(out.bindings, data.joint, [child]);
    }
  }
  return out;
}

const sameReading = (a: Reading, b: Reading): boolean =>
  a === b || (sameList(a.refs, b.refs) && sameList(a.resolved, b.resolved, samePoseValue));

/**
 * Read a rig out of the scene: the skeleton in `id`'s `data.skeleton`, placed by that node's
 * pose in the scene's space, and under it every node whose data has a `skin` or names a `joint`. A joint the
 * skeleton lacks, one renamed or removed since, is left out: a node naming it is not bound,
 * and a skin weighing it bends by its other joints.
 */
export function rigFromNode<TPose>(
  scene: RigNodeSource<TPose>,
  id: NodeId,
  descriptor: PoseDescriptor<TPose> = AUTO_POSE_DESCRIPTOR as PoseDescriptor<TPose>,
): RigNodeParts {
  const { skeleton, bindings, skins } = read(scene, id, descriptor);
  return { skeleton, bindings, skins };
}

/** Warn of the nodes under rig `node` that `parts` leaves out. */
function useRigNodeWarnings(node: NodeId, parts: Reading): void {
  const dangling = parts.dangling.join(', ');
  const pathless = parts.pathless.join(', ');
  useEffect(() => {
    if (dangling) console.warn(`useRigNode: nodes under rig "${node}" name joints its skeleton lacks, and are left out: ${dangling}.`);
  }, [node, dangling]);
  useEffect(() => {
    if (pathless) console.warn(`useRigNode: nodes under rig "${node}" have a skin and no path to bend, and are left out: ${pathless}.`);
  }, [node, pathless]);
}

/** Options for `useRigNode`. */
export interface UseRigNodeOptions<TPose>
  extends Pick<BindRigOptions<TPose>, 'apply' | 'descriptor' | 'restPath' | 'storePath'> {
  scene: RigScene<TPose> & RigNodeSource<TPose> & {
    subscribe(listener: () => void): () => void;
    getVersion(): number;
  };
  /** The node whose data holds the skeleton. */
  node: NodeId;
  /** Weights bound in place of a node's `data.skin` while they are held. Give it the
   *  `RigEditState` `@weasel-js/rig`'s weight tool has, and a stroke bends the path as it is painted. */
  painting?: PaintedSkins;
}

/**
 * A {@link Rig} read from a node, as {@link rigFromNode} reads it. It is bound again when the rig node
 * or a node under it changes its data or where it is, whatever moved it; when `restPath` answers another
 * path; or when nodes under it come or go. An edit elsewhere in the scene leaves it alone. A rig bound again keeps its `target`,
 * with the animations running on it, its committed pose, and its placement, unless the skeleton's
 * joints were added, removed, renamed, or reordered. Then it has a new `target`, which takes over the
 * placement and the pose of every joint the skeleton still names. Animations go on running on the
 * target they were started on and show through the new one, so a joint that was renamed stops moving.
 * A bake stops what is animating it and leaves it at the bind pose and unplaced, since the nodes it
 * binds then hold the baked frame as their rest. A node with a skin and no path to bend is left out, with a warning. While the rig
 * node is deleted, has no skeleton, or is flattened to nothing, the last rig holds. Given another `scene` or `node`, it starts
 * afresh on that rig, as if just mounted.
 */
export function useRigNode<TPose>(options: UseRigNodeOptions<TPose>): Rig {
  const { scene, node, apply, descriptor, restPath, storePath, painting } = options;
  const version = useSyncExternalStore(scene.subscribe, scene.getVersion);
  // Called through `painting`, so a class implementing `PaintedSkins` keeps its `this`.
  const [listenPainted, readPainted] = useMemo(() => (painting
    ? [(fn: () => void) => painting.listen(fn), () => painting.painted()] as const
    : [noWord, unpainted] as const), [painting]);
  const painted = useSyncExternalStore(listenPainted, readPainted);
  const readNow = (): Reading =>
    read(scene, node, descriptor ?? (AUTO_POSE_DESCRIPTOR as PoseDescriptor<TPose>), painted, restPath ?? dataRestPath);
  const next = useMemo(
    () => {
      if (!(scene.get(node)?.data as RigNodeData | null | undefined)?.skeleton) return null;
      const reading = readNow();
      // Flattened to nothing, the skeleton has no way back to bind by.
      return mat3.invert(reading.skeleton.frame!) ? reading : null;
    },
    // `version` is what says the scene may answer differently.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scene, node, descriptor, restPath, version, painted],
  );
  // Each read makes new objects; the rig must outlive a read that found nothing changed.
  const [held, setHeld] = useState(() => next ?? readNow());
  let parts = held;
  if (next !== null) parts = sameReading(held, next) ? held : next;
  // A rig node deleted, flattened, or without its skeleton keeps the last rig: an undo can bring it back. A node this rig
  // was never read from has no last rig, and throws as it would on mount.
  else if (held.scene !== scene || held.node !== node) parts = readNow();
  if (parts !== held) setHeld(parts);
  useRigNodeWarnings(node, parts);
  const seat = useRigSeat(parts.skeleton, scene, node);
  const rig = useSeatedRig({
    scene, skeleton: parts.skeleton, bindings: parts.bindings, skins: parts.skins, apply, descriptor, restPath, storePath,
  }, seat);
  // The baked frame is the document's now, which the next binding reads as its rest.
  return useMemo((): Rig => ({
    ...rig,
    bake(label) {
      const baked = bakeSeat(seat, label);
      if (baked) resetSeat(baked);
    },
  }), [rig, seat]);
}
