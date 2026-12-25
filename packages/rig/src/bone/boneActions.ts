import type { Action, ActionDeps, InvocationCtx } from '@weasel-js/routing';
import { ActionDisabledReason, defineAction } from '@weasel-js/routing';
import type { Op } from '@weasel-js/history';
import type { Scene } from '@weasel-js/core';
import { commitOps } from '@weasel-js/core';
import { rigMembersOf, unplaceSkeleton, worldPoseOf, type RigNodeData } from '@weasel-js/core';
import { addJoint, dropSkinJoints, jointPositions, moveJoint, removeJoint } from '@weasel-js/animator';
import type { Skeleton } from '@weasel-js/animator';
import { mat3 } from '@weasel-js/geom';
import { screenJointAt, viewScaleFor, type PlacedRig } from './placedRig';
import { activeJointIn, type RigEditState } from './rigEditState';
import type {} from '../actionParamSchema';
import * as coreOps from '@weasel-js/core/ops';

/** What the bone tool's actions read and write, all of it the tool's own. */
export interface BoneEnv {
  scene(): Scene<unknown, string, unknown>;
  /** The rig node and its skeleton in the scene's space, or `null` with nothing to edit. */
  placed(): PlacedRig | null;
  state: RigEditState;
  /** Screen px around a joint within which a press takes it. */
  reachPx(): number;
  /** Show `skeleton` in place of the document's while a drag shapes it; `null` ends that. */
  show(skeleton: Skeleton | null): void;
  shown(): Skeleton | null;
}

const eligible = { capability: 'rig.edit' } as const;

const jointUnder = (env: BoneEnv, deps: ActionDeps, skeleton: Skeleton, p: { x: number; y: number }): string | null =>
  screenJointAt(skeleton, p.x, p.y, env.reachPx(), viewScaleFor(deps));


/** Write `next`, a skeleton in the scene's space, into the rig node, and take `removed`
 *  joints out of the skins and `joint` bindings under it, as one undo entry. A point only the
 *  removed joints weighed goes to `heir`, their surviving parent. */
function commitSkeleton(
  env: BoneEnv,
  deps: ActionDeps,
  { id, descriptor }: PlacedRig,
  next: Skeleton,
  label: string,
  removed: readonly string[] = [],
  heir: string | null = null,
): void {
  const scene = env.scene();
  const node = scene.get(id);
  if (!node) return;
  const skeleton = unplaceSkeleton(next, worldPoseOf(scene, id, 'document'), descriptor);
  const ops: Op[] = [coreOps.setData({
    id, from: node.data, to: { ...(node.data as object), skeleton }, label,
  })];
  for (const child of removed.length > 0 ? rigMembersOf(scene, id) : []) {
    const data = scene.get(child)?.data as RigNodeData | null | undefined;
    if (!data) continue;
    const kept = data.skin && dropSkinJoints(data.skin, removed, heir === null ? undefined : { heir });
    const unbind = data.joint !== undefined && removed.includes(data.joint);
    if ((kept && kept !== data.skin) || unbind) {
      const to: RigNodeData = { ...data, ...(kept ? { skin: kept } : {}) };
      if (unbind) delete to.joint;
      ops.push(coreOps.setData({ id: child, from: data, to, label }));
    }
  }
  commitOps({ ...deps, scene }, ops, label);
}

function shapeAction(env: BoneEnv, shaping: () => true | ActionDisabledReason): Action {
  return {
    id: 'bone.shape',
    label: 'Bone — move a joint or draw a bone',
    eligible,
    requires: ['view', 'operands', 'applyOps'],
    enabled: shaping,
    invoker: {
      timing: 'ongoing',
      start: ({ deps, drag, world }: InvocationCtx) => {
        const at = env.placed();
        if (!at) return {};
        const press = drag?.start ?? world;
        const before = env.state.active();
        const beforeRig = env.state.activeRig?.() ?? null;
        const hit = jointUnder(env, deps, at.skeleton, press);
        let origin = at.skeleton;
        let name = hit;
        if (name === null) {
          let parent = activeJointIn(env.state, at.id, origin);
          if (parent === null) ({ skeleton: origin, name: parent } = addJoint(origin, null, press.x, press.y));
          ({ skeleton: origin, name } = addJoint(origin, parent, press.x, press.y));
        }
        const joint = name;
        const from = jointPositions(origin).get(joint)!;
        env.state.setActive(joint, at.id);
        // The drag keeps its own skeleton: the tool's teardown may clear what `env.shown()` holds while it runs.
        let next = origin;
        env.show(next);
        let moved = false;
        return {
          onMove: (move: InvocationCtx) => {
            const dx = move.world.x - press.x;
            const dy = move.world.y - press.y;
            moved = dx !== 0 || dy !== 0;
            next = moveJoint(origin, joint, from.x + dx, from.y + dy);
            env.show(next);
          },
          // The dispatcher hands `onEnd` a context with empty deps.
          onEnd: (_end: InvocationCtx, reason: 'commit' | 'cancel') => {
            env.show(null);
            // A drag that ends where it pressed adds no bone and moves no joint.
            if (reason === 'cancel' || (hit === null && !moved)) {
              env.state.setActive(before, beforeRig);
              return;
            }
            if (!moved) return;
            commitSkeleton(env, deps, at, next, hit === null ? 'Add bone' : 'Move joint');
          },
        };
      },
    },
  };
}

/** The bone tool's actions: `bone.shape`, `bone.pick`, `bone.remove`, and `bone.deselect`. */
export function createBoneActions(env: BoneEnv): Action[] {
  const editing = () => (env.placed() ? true : ActionDisabledReason.NotApplicable);
  // Nothing drawn on a node flattened to a line has a place in it.
  const shaping = () => {
    const frame = env.placed()?.skeleton.frame;
    return frame && mat3.invert(frame) ? true : ActionDisabledReason.NotApplicable;
  };
  const hasActive = () => {
    const at = env.placed();
    return at && activeJointIn(env.state, at.id, at.skeleton) !== null ? true : ActionDisabledReason.NotApplicable;
  };
  return [
    shapeAction(env, shaping),
    defineAction({
      id: 'bone.pick',
      label: 'Bone — pick the active joint',
      eligible,
      requires: ['view'],
      enabled: editing,
      invoker: {
        timing: 'immediate',
        run: (deps, params) => {
          const press = params?.press;
          const at = env.placed();
          if (!at || !press) return;
          env.state.setActive(jointUnder(env, deps, at.skeleton, press), at.id);
        },
      },
    }),
    {
      id: 'bone.remove',
      label: 'Bone — remove the active joint',
      eligible,
      requires: ['operands', 'applyOps'],
      // Declining with no joint active leaves Delete to the ambient `delete`.
      enabled: hasActive,
      invoker: {
        timing: 'immediate',
        run: (deps) => {
          const at = env.placed();
          const name = at && activeJointIn(env.state, at.id, at.skeleton);
          if (!at || name == null) return;
          const parent = at.skeleton.joints.find((j) => j.name === name)!.parent;
          const { skeleton, removed } = removeJoint(at.skeleton, name);
          commitSkeleton(env, deps, at, skeleton, 'Remove joint', removed, parent);
          env.state.setActive(parent, at.id);
        },
      },
    },
    {
      id: 'bone.deselect',
      label: 'Bone — clear the active joint',
      eligible,
      enabled: hasActive,
      invoker: { timing: 'immediate', run: () => env.state.setActive(null) },
    },
  ];
}
