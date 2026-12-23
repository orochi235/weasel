import type { PoseDescriptor } from '../../core/geometry/poseDescriptor';
import type { NodeId, PoseOverride } from '../../core/scene/types';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { mat3, type GlMat3 } from '@weasel-js/geom';
import type { Target } from '@weasel-js/animator';
import { resolveSkeleton } from '@weasel-js/animator';
import type { SkeletonPose, Skeleton } from '@weasel-js/animator';
import type { Skin } from '@weasel-js/animator';
import { createRigSeat, type RigBinding, type RigSeat } from './rigSeat';
import { carryBoxPath } from '../../core/scene/depFrame';
import { depthOf, rigFrames } from './rigFrames';
import {
  dataRestPath, skinMembers, storePathOf, type RestPath, type RigMember, type SkinScene, type StorePath,
} from './skinBinding';

/** The part of a scene a rig writes to. */
export interface RigScene<TPose> extends SkinScene<TPose> {
  batch<T>(label: string, fn: () => T): T;
}

/** What a `RigApply` knows about the node it is posing. */
export interface RigApplyContext<TPose> {
  /** The joint the node rides. */
  joint: string;
  node: NodeId;
  /** The node's document pose in the scene's space when the rig was bound — where it sits at the bind pose. */
  rest: TPose;
  /** The joint's world transform at the bind pose. */
  restWorld: GlMat3;
  /** `world * inverse(restWorld)`: the motion since the bind pose, in world
   *  space. Carrying `rest` by it is what welding the node to the joint means. */
  fromRest: GlMat3;
}

/** Turns a joint's world transform into a pose for one bound node, in the scene's space: the rig stores it in
 *  the frame of the node's container. The only part of a rig that knows the scene's pose shape. */
export type RigApply<TPose> = (world: GlMat3, ctx: RigApplyContext<TPose>) => TPose;

/** Options for `bindRig`. */
export interface BindRigOptions<TPose> {
  scene: RigScene<TPose>;
  skeleton: Skeleton;
  /** Joint name → the node or nodes that ride it. Each node keeps the offset
   *  from its joint that it has at the bind pose, and rides one joint: naming it twice throws. */
  bindings?: Readonly<Record<string, NodeId | readonly NodeId[]>>;
  /** Node id → the weights its path bends by. Where a bound node moves whole with one joint,
   *  a skinned node's points each follow their own joints, and the rig shows the bent path
   *  through the node's pose override, posed at the path's bounds. */
  skins?: Readonly<Record<NodeId, Skin>>;
  /** Where a skinned node's path is drawn when the rig is bound. Default
   *  {@link dataRestPath}: the node's `data.path`, through its pose. One that reads elsewhere
   *  needs a `storePath` for the rig to bake. */
  restPath?: RestPath<TPose>;
  /** A skinned node's data with its bent path in it, for a bake to write: what puts the path
   *  where `restPath` reads it. Default: `data.path`, which goes with the default `restPath`. */
  storePath?: StorePath<TPose>;
  /** Default: {@link rigidRigApply} over `descriptor`. */
  apply?: RigApply<TPose>;
  /** The descriptor the default `apply` reads and writes poses through.
   *  Default `AUTO_POSE_DESCRIPTOR`. */
  descriptor?: PoseDescriptor<TPose>;
}

/** A skeleton bound to scene nodes, as `bindRig` returns it. */
export interface Rig {
  readonly skeleton: Skeleton;
  /**
   * The rig's pose as a value an animator moves. Its committed value starts as `{}`, the bind
   * pose, and each frame the rig is posed with what the target shows. A clip is a
   * `SampledTrack<SkeletonPose>` given this as its `target`: clips on one rig crossfade by their
   * `weight`s, weights short of 1 leave the rest to the committed pose, and a `spring` or
   * `tween` from a pose away from the committed one adds on top. `animator.hold` shows a pose made elsewhere the same way, an
   * IK solve included.
   */
  readonly target: Target<SkeletonPose>;
  /**
   * Commit `pose` and move every bound node to what the target now shows, which is `pose`
   * unless something is animating the target; a hold on it weighs the new pose in when it is
   * next read, at the animator's next frame or the hold's `touch()`. Writes go through the scene's pose overrides —
   * no history entry, no document write, no version bump — and are committed. `root`, where
   * given, replaces the placement, as {@link Rig.place}.
   */
  pose(pose: SkeletonPose, root?: GlMat3): void;
  /** Place the rig in the world by `root`, which may mirror it, and pose it there. It stays
   *  until placed again; with no `root`, the rig goes back to where its skeleton puts it. */
  place(root?: GlMat3): void;
  /** The joint world transforms as the rig was last posed, root applied. */
  world(): ReadonlyMap<string, GlMat3>;
  /** Write the current frame into the document poses of the nodes showing it, as one
   *  undo entry, and drop the overrides. A skinned node's bent path goes into
   *  its `data.path`, or where `storePath` puts it; without one, a rig given its own
   *  `restPath` throws and writes nothing. Later frames stay relative to the bind-time rest, so
   *  baking does not compound. */
  bake(label?: string): void;
  /** Drop the overrides; the nodes show their document poses again until the
   *  rig is next posed. */
  release(): void;
}

/**
 * Carries a node rigidly with its joint: the rest pose's center moves by
 * `fromRest`, and its rotation turns with the rest pose's x-axis. Scale in the
 * joint chain moves positions but not sizes — the pose model holds no shear,
 * and a sized pose under anisotropic scale would need one. Write an `apply`
 * that reads `world` to size nodes from joint scale.
 */
export function rigidRigApply<TPose>(descriptor: PoseDescriptor<TPose>): RigApply<TPose> {
  return (_world, { rest, fromRest }) => {
    const b = descriptor.getBounds(rest);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const [nx, ny] = mat3.transformPoint(fromRest, cx, cy);
    const moved = descriptor.translate
      ? descriptor.translate(rest, nx - cx, ny - cy)
      : descriptor.remapBounds(rest, b, { ...b, x: b.x + nx - cx, y: b.y + ny - cy });
    if (!descriptor.withRotation) return moved;
    const r0 = descriptor.getRotation?.(rest) ?? 0;
    const ux = Math.cos(r0);
    const uy = Math.sin(r0);
    return descriptor.withRotation(
      moved,
      Math.atan2(fromRest[1] * ux + fromRest[4] * uy, fromRest[0] * ux + fromRest[3] * uy),
    );
  };
}

/**
 * Bind a skeleton's joints to scene nodes. The rig resolves its own hierarchy and puts each node where its
 * joints say in the scene's space, whatever containers it is under, so the scene's tree stays free to order
 * and group nodes for drawing.
 */
export function bindRig<TPose>(options: BindRigOptions<TPose>): Rig {
  const seat = createRigSeat(options.skeleton);
  const { rig, binding } = bindRigOn(options, seat);
  seat.binding = binding;
  return rig;
}

/** {@link bindRig} on a seat the caller keeps. The rig shows the seat's target once its
 *  `binding` is the seat's. */
export function bindRigOn<TPose>(
  options: BindRigOptions<TPose>,
  seat: RigSeat,
): { rig: Rig; binding: RigBinding } {
  const { scene, skeleton } = options;
  const descriptor = options.descriptor ?? (AUTO_POSE_DESCRIPTOR as PoseDescriptor<TPose>);
  const apply = options.apply ?? rigidRigApply(descriptor);
  const restWorlds = resolveSkeleton(skeleton, {});
  const restInverses = new Map<string, GlMat3>();
  const requireRestInverse = (joint: string): GlMat3 => {
    let inverse = restInverses.get(joint);
    if (inverse) return inverse;
    const restWorld = restWorlds.get(joint);
    if (!restWorld) throw new Error(`bindRig: the skeleton has no joint "${joint}".`);
    inverse = mat3.invert(restWorld) ?? undefined;
    if (!inverse) throw new Error(`bindRig: joint "${joint}" is singular at the bind pose.`);
    restInverses.set(joint, inverse);
    return inverse;
  };

  const frames = rigFrames(scene);
  const members = skinMembers(scene, frames, options.skins ?? {}, options.restPath ?? dataRestPath, descriptor);
  const jointOf = new Map<NodeId, string>();
  for (const [joint, ids] of Object.entries(options.bindings ?? {})) {
    requireRestInverse(joint);
    const restWorld = restWorlds.get(joint)!;
    for (const node of typeof ids === 'string' ? [ids] : (ids as readonly NodeId[])) {
      if (options.skins && Object.hasOwn(options.skins, node)) {
        throw new Error(`bindRig: node "${node}" is both bound to joint "${joint}" and skinned.`);
      }
      const had = jointOf.get(node);
      if (had !== undefined) throw new Error(`bindRig: node "${node}" is bound to joints "${had}" and "${joint}".`);
      jointOf.set(node, joint);
      if (!scene.get(node)) throw new Error(`bindRig: joint "${joint}" is bound to node "${node}", which the scene lacks.`);
      const rest = frames.world(node);
      members.push({
        node,
        entry: {},
        joints: [joint],
        at: (world, motions) => ({ pose: apply(world.get(joint)!, { joint, node, rest, restWorld, fromRest: motions.get(joint)! }) }),
      });
    }
  }
  const joints = new Set(members.flatMap((m) => m.joints));
  joints.forEach(requireRestInverse);
  // A container the rig moves goes before the nodes in it, which are stored in its frame.
  const depths = new Map(members.map((m) => [m.node, depthOf(scene, m.node)]));
  members.sort((a, b) => depths.get(a.node)! - depths.get(b.node)!);

  const placed = (pose: SkeletonPose): Map<string, GlMat3> => {
    const local = resolveSkeleton(skeleton, pose);
    const { root } = seat;
    if (root) for (const [name, m] of local) local.set(name, mat3.multiply(root, m));
    return local;
  };
  // Until this binding shows a pose, the seat's own: a rig bound again may come to a posed, placed seat.
  let world: ReadonlyMap<string, GlMat3> | null = null;

  const hide = (m: RigMember<TPose>) => {
    scene.overrides.clear(m.node, m.entry);
    delete m.entry.pose;
    delete m.entry.path;
  };
  const drop = () => members.forEach(hide);
  // A rig bound again on its seat acts through the binding the seat has now, never one dropped.
  const release = () => {
    seat.shown = false;
    drop();
    if (seat.binding !== binding) seat.binding?.drop();
  };

  const show = (pose: SkeletonPose): void => {
    const local = placed(pose);
    const motions = new Map<string, GlMat3>();
    for (const joint of joints) motions.set(joint, mat3.multiply(local.get(joint)!, requireRestInverse(joint)));
    frames.begin();
    // Every member is worked out before any is shown, so an `apply` that throws leaves the last frame whole.
    const next = members.map((m): PoseOverride<TPose> | null => {
      if (!scene.get(m.node)) return null;
      const { pose: at, path } = m.at(local, motions);
      const stored = frames.stored(m.node, at);
      if (stored === null) return null;
      // A shown path is read in the box of the pose beside it.
      return path ? { pose: stored, path: carryBoxPath(path, at, stored) } : { pose: stored };
    });
    world = local;
    members.forEach((m, i) => {
      const entry = next[i];
      if (!entry) {
        hide(m);
        return;
      }
      Object.assign(m.entry, entry);
      // Checked every frame: the table drops a node's overrides when the node goes.
      if (!scene.overrides.has(m.node, m.entry)) scene.overrides.set(m.node, m.entry);
    });
    seat.shown = true;
    scene.overrides.commit();
  };

  const binding: RigBinding = { show, drop };
  const { target } = seat;
  const rig: Rig = {
    skeleton,
    target,
    pose(pose, at) {
      if (at) seat.root = at;
      target.commit(pose);
      // A commit at rest shows itself; under a run, the new pose shows beneath it now, not next frame.
      if (target.active) seat.binding?.show(target.read());
    },
    place(at) {
      seat.root = at;
      seat.binding?.show(target.read());
    },
    world: () => (world ??= placed(target.read())),
    bake(label = 'Bake rig pose') {
      const shown = members.filter((m) => scene.overrides.has(m.node, m.entry));
      if (shown.length === 0) return;
      const writes = shown.map(({ node, entry }) => {
        const pose = entry.pose!;
        return { node, pose, data: entry.path && storePathOf(options)({ ...scene.get(node)!, pose }, entry.path) };
      });
      scene.batch(label, () => {
        for (const { node, pose, data } of writes) {
          if (data !== undefined) scene.update(node, { data: data as never });
          scene.setPose(node, pose);
        }
      });
      release();
    },
    release,
  };
  return { rig, binding };
}
