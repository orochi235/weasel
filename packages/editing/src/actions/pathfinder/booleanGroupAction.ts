import type { BooleanShapeOp, AnyScene } from '@weasel-js/core/engine';
import { booleanGroupFields, followerMoveOps, followerMoves, requiresContent, rootsAmong, inPaintOrder, slotAbove, writesLocked } from '@weasel-js/core';
import { asNodeId, groupingSite, pageIdOf, commitOps, defaultCommitAdapter, AUTO_POSE_DESCRIPTOR, unionBounds, scenePoseFrame, poseDescriptorForNode, translatePoseViaDescriptor, visualBoundsViaDescriptor } from '@weasel-js/core/engine';
import type { SceneNode as Node } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { ActionDisabledReason, type Action, type NodeId } from '@weasel-js/routing';
import { icon } from '../../icons.gen';
import { PATHFINDER_GROUP } from '../../actionGroups';
import * as coreOps from '@weasel-js/core/ops';
import { anyLocked } from '../lockedWrites';

const PAINT_KEYS = ['fill', 'stroke'] as const;

/**
 * The ops that put `ids` under a new boolean group of `op`, in the frontmost one's place
 * in the container `groupingSite` names, labeled `label`; nothing moves on
 * screen, unless the operands lie wholly off every page with the pasteboard
 * off and move onto one, and a node following one that changes page goes
 * where `followerMoves` says. The group wears the frontmost
 * operand's `fill` and `stroke`. The operands are the outermost of `ids`, so a selected node's selected
 * descendant stays where it is. Null when fewer than two operands are nodes on one layer, or when one would land in
 * a singular frame. `locked` when an operand, the container it lands in, or a follower it moves is locked, as Group.
 * The group takes the id `group`, minted from the scene when it is not given.
 */
export function booleanGroupOps(
  scene: AnyScene,
  ids: readonly string[],
  op: BooleanShapeOp = 'union',
  label = 'Make Boolean Group',
  group?: NodeId,
): { ops: Op[]; group: NodeId; locked: boolean } | null {
  const nodes = inPaintOrder(scene, rootsAmong(scene, ids)
    .map((id) => scene.get(id))
    .filter((n): n is Node<unknown, string, unknown> => n !== undefined));
  if (nodes.length < 2 || new Set(nodes.map((n) => n.layer)).size > 1) return null;
  const front = nodes.at(-1)!;
  const frame = scenePoseFrame(scene);
  const worlds = new Map(nodes.map((n) => [n.id, frame.world(n.id)]));
  const descriptorOf = (id: NodeId) => poseDescriptorForNode(AUTO_POSE_DESCRIPTOR, scene.get(id)!);
  const bounds = unionBounds([...worlds].map(([id, pose]) => visualBoundsViaDescriptor(pose, descriptorOf(id))));
  const { parent, shift } = groupingSite(scene, nodes.map((n) => n.id), bounds);
  const shifted = shift.dx !== 0 || shift.dy !== 0;
  const translate = (id: NodeId, pose: unknown) => translatePoseViaDescriptor(pose, shift.dx, shift.dy, descriptorOf(id));
  if (shifted) for (const [id, pose] of worlds) worlds.set(id, translate(id, pose));
  const index = slotAbove(scene, parent, front.id);
  const own = (front.data ?? {}) as Record<string, unknown>;
  const data = { boolean: op, ...Object.fromEntries(PAINT_KEYS.filter((k) => Object.hasOwn(own, k)).map((k) => [k, own[k]])) };
  const page = parent === null ? null : pageIdOf(scene, parent);
  // A follower under a member goes where the members' shift carries it.
  const followers = followerMoves(scene, new Map(nodes.map((n) => [n.id as string, page])),
    shifted ? (id) => translate(id, frame.world(id)) : undefined);
  const locals = new Map<NodeId, unknown>();
  for (const n of nodes) {
    const local = frame.localUnder(parent, worlds.get(n.id)!);
    if (local === null) return null;
    locals.set(n.id, local);
  }
  if (followers === null) return null;
  group ??= scene.mintId();
  const ops: Op[] = [
    coreOps.insert({
      node: { ...booleanGroupFields(), id: group, layer: front.layer, pose: front.pose, data, parent } as Node<unknown, string, unknown>,
      ...(index !== undefined ? { index } : {}),
      label,
    }),
  ];
  nodes.forEach((n, i) => {
    ops.push(coreOps.reparent({ id: n.id, fromParentId: n.parent ?? null, toParentId: group, toIndex: i, label }));
    // The group derives its pose from its members, so it is no frame: they keep the frame it sits in.
    ops.push(coreOps.setPose<unknown>({ id: n.id, from: n.pose, to: locals.get(n.id), label }));
  });
  const followerOps = followerMoveOps(followers, label);
  ops.push(...followerOps);
  const locked = anyLocked(scene, parent === null ? nodes.map((n) => n.id) : [parent, ...nodes.map((n) => n.id)])
    || writesLocked(scene, followerOps);
  return { ops, group, locked };
}

/** {@link booleanGroupOps} committed straight to `scene` as one undo entry. Returns the group's id, or null, as when
 *  it would rewrite a locked node or the scene refuses the batch. */
export function makeBooleanGroup(scene: AnyScene, ids: readonly string[], op: BooleanShapeOp = 'union'): NodeId | null {
  const made = booleanGroupOps(scene, ids, op);
  if (!made || made.locked) return null;
  return scene.applyBatch(made.ops, 'Make Boolean Group', defaultCommitAdapter(scene)) ? made.group : null;
}

/** Put the selection under a new boolean group, a union until its operation is changed. */
export const makeBooleanGroupAction: Action & { requires: string[] } = {
  id: 'pathfinder.booleanGroup',
  label: 'Make Boolean Group',
  icon: icon('booleanGroup'),
  group: PATHFINDER_GROUP,
  eligible: { capability: 'shape.create' },
  requires: ['scene', 'operands', 'applyOps'],
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const { scene, operands } = deps;
      if (!scene || !operands) return;
      const made = booleanGroupOps(scene as AnyScene, operands.get());
      if (made && !made.locked) commitOps(deps, made.ops, 'Make Boolean Group', { select: [made.group] });
    },
  },
  enabled: (deps) => {
    const given = requiresContent(2)(deps);
    if (given !== true) return given;
    if (!deps?.scene) return ActionDisabledReason.NotApplicable;
    const scene = deps.scene as AnyScene;
    const operands = deps.operands!.get();
    if (rootsAmong(scene, operands).length < 2) return ActionDisabledReason.SelectionRequired;
    // A placeholder id: asking must not spend one of the scene's.
    const made = booleanGroupOps(scene, operands, 'union', 'Make Boolean Group', asNodeId(''));
    if (made === null) return ActionDisabledReason.NotApplicable;
    return made.locked ? ActionDisabledReason.Locked : true;
  },
};
