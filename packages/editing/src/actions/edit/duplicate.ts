import {
  ActionDisabledReason, type Action, type ActionDeps, type ActionUnavailable, type NodeId,
} from '@weasel-js/routing';
import { commitOps, leadUnder, nodeDescriptors, poseDescriptorOf, translatePoseViaDescriptor, scenePoseFrame, type TranslateLead } from '@weasel-js/core/engine';
import {
  copyOps, copyRefusal, leadingTarget, translateLead, translateTargets, requiresContent, storedDelta, recordTransform,
  DUPLICATE_OFFSET, planeScaleBetween, translationTaken,
} from '@weasel-js/core';
import { icon } from '../../icons.gen';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import { pref } from '@weasel-js/prefs-schema';
import { isFiniteNumber } from '@weasel-js/registry';
import { EDIT_GROUP } from '../../actionGroups';
import { copiesLocked } from '../lockedWrites';

const offsetLeaf = (name: string, axis: string) => pref.number(name, DUPLICATE_OFFSET, {
  description: `How far the copies land from the originals ${axis}, in world units.`, min: -500, max: 500, step: 1,
});

/** Duplicate's params as a form: the last-operation panel's after a run. */
export const DUPLICATE_PARAMS = pref.group('Duplicate', {
  dx: offsetLeaf('Horizontal offset', 'across'),
  dy: offsetLeaf('Vertical offset', 'down'),
});

const offsetOf = (v: unknown): number => (isFiniteNumber(v) ? v : DUPLICATE_OFFSET);

/** How far copies land from their sources: {@link RepeatableTransform}'s duplicate, with or without its lead. */
interface CopyOffset {
  readonly dx: number;
  readonly dy: number;
  readonly lead?: TranslateLead<unknown>;
}

/** The reason a container gives for not taking the copies of `ids` (`copyRefusal`), or null. */
function refusedCopies(deps: ActionDeps, ids: readonly string[]): string | null {
  // Asked with `in`: a dev deps bag throws on an undeclared read.
  const canDropInto = 'canDropInto' in deps ? deps.canDropInto : undefined;
  return copyRefusal(deps.scene!, ids, canDropInto)?.reason ?? null;
}

/** Whether {@link copySelection} could copy the selection now, as an action's `enabled` answers: a container too full
 *  to take the copies answers its own reason. */
export function copyAnswer(deps: ActionDeps | undefined): true | ActionUnavailable {
  const given = requiresContent(1)(deps);
  if (given !== true || !deps?.scene) return given;
  const ids = deps.operands?.get() ?? [];
  return copiesLocked(deps.scene, ids) ? ActionDisabledReason.Locked : refusedCopies(deps, ids) ?? true;
}

/** {@link duplicateSelection}, offset by `offset.lead` where it has one, answering also the lead the copies took. */
export function copySelection(
  deps: ActionDeps,
  { dx, dy, lead: given }: CopyOffset,
  label: string,
): { copies: string[]; lead: TranslateLead<unknown> | undefined } | null {
  const selection = deps.operands;
  const scene = deps.scene;
  if (!selection || !scene) return null;
  const ids = selection.get();
  if (ids.length === 0 || copiesLocked(scene, ids) || refusedCopies(deps, ids) !== null) return null;

  const descriptorOf = nodeDescriptors(scene, poseDescriptorOf(deps.poseDescriptor));
  const frame = scenePoseFrame(scene);
  // As a drag moves them: a child is left to its frame, unless its group is not one, as a boolean group isn't.
  // A copy deriving from something not copied is stored plain at the pose it shows (`copyOps`), and offset as one.
  const targets = translateTargets(scene, frame, ids);
  const moved = new Set(targets);
  const first = leadingTarget(ids, targets);
  const lead = given ?? (first === undefined ? undefined : translateLead(frame, descriptorOf(first), first, dx, dy));
  // The offset is measured in the first node's plane; a copy on another parallax plane takes it carried into its own,
  // and the lead only where that leaves its step the first's. Asked with `in`: a dev deps bag throws on an undeclared read.
  const view = 'view' in deps ? deps.view : undefined;
  const layerOf = (id: string | undefined) => (id === undefined ? undefined : scene.get(id as NodeId)?.layer as string | undefined);
  const stepOf = (id: string): { dx: number; dy: number } => {
    const k = view === undefined ? null : planeScaleBetween(view, scene, layerOf(first), layerOf(id));
    return k === null ? { dx, dy } : { dx: dx * k.x, dy: dy * k.y };
  };
  const { ops, copies } = copyOps(
    scene,
    ids,
    (id, node) => {
      const step = stepOf(id);
      const l = moved.has(id) ? storedDelta(frame, descriptorOf(id), id, step.dx, step.dy) : null;
      if (l === null) return { pose: node.pose };
      const under = lead && step.dx === dx && step.dy === dy ? leadUnder(frame.pc, frame.parentWorld(id), lead) : undefined;
      const pose = translatePoseViaDescriptor(node.pose, l.dx, l.dy, descriptorOf(id), under);
      const data = deps.geometryProjection?.transform(
        { id, data: node.data, pose: node.pose }, translationTaken(descriptorOf(id), node.pose, pose, l.dx, l.dy, under), { from: node.pose, to: pose },
      );
      return { pose, data: data ?? undefined };
    },
    label,
  );

  if (ops.length === 0) return null;
  return commitOps(deps, ops, label, { select: copies }) ? { copies, lead } : null;
}

/**
 * Copy each selected node, with its subtree, offset by `(dx, dy)` in world
 * space whatever frame it is stored in, as one
 * undoable batch labeled `label`, and select the copies. Where `(dx, dy)`
 * is a different world step for each pose, as under a 3D camera, every copy
 * takes the first selected one's. Returns the copies'
 * ids, or null when nothing was copied, a lock stands in the copies' way, a container refuses them, or the scene refused them.
 */
export function duplicateSelection(
  deps: ActionDeps,
  dx: number,
  dy: number,
  label = 'Duplicate',
): string[] | null {
  return copySelection(deps, { dx, dy }, label)?.copies ?? null;
}

/**
 * Static descriptor for the `duplicate` Action. Copies each selected node —
 * with its subtree, so duplicating a group produces a populated group — offset
 * by a small nudge, as one undoable batch, then selects the copies.
 */
export const duplicateAction: Action & { requires: string[] } = {
  id: 'duplicate',
  label: 'Duplicate',
  icon: icon('duplicate'),
  group: EDIT_GROUP,
  // Cmd/Ctrl+D is `transformAgain`, which duplicates when nothing else is
  // there to repeat.
  defaultBinding: [{ spec: { kind: 'key', key: 'd', mods: { mod: true, shift: true }, phase: BETWEEN_GESTURES }, opts: { id: 'duplicate.key' } }],
  eligible: { capability: ['scene.edit', 'node.select'] },
  // `operands` is read by the `enabled` gate as well as the invoker. An
  // undeclared read throws inside the dev-build deps Proxy before the gate can
  // answer, which is how this action spent a while doing nothing at all.
  requires: ['scene', 'operands', 'applyOps', 'poseDescriptor', 'geometryProjection', 'view', 'canDropInto'],
  params: DUPLICATE_PARAMS,
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const scene = deps.scene;
      const selection = deps.operands;
      if (!scene || !selection) return;
      const dx = offsetOf(params?.dx);
      const dy = offsetOf(params?.dy);
      const made = copySelection(deps, { dx, dy }, 'Duplicate');
      if (made) recordTransform(scene, { kind: 'duplicate', dx, dy, ...(made.lead ? { lead: made.lead } : {}) }, made.copies);
    },
  },
  enabled: (deps) => copyAnswer(deps),
};
