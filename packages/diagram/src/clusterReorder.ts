/**
 * Reordering a cluster or container marked `reorder`: a member dragged along that axis among
 * its siblings, which slide into the places they would take, or the selected
 * one stepped with Alt and an arrow key. A container's member dragged out of its box goes to the move instead. Nothing is written: the host hears
 * the new order, writes it to its data, and layout keeps it.
 */
import { type Contribution, type FeaturePreset, type RectPose, type Scene } from '@weasel-js/core';
import { ActionDisabledReason, BETWEEN_GESTURES, type Action, type ActionDeps } from '@weasel-js/routing';
import { bodyPredicate } from '@weasel-js/gestures';
import type { Point as Vec2 } from '@weasel-js/geom';
import { moveItems, nudgeGap } from '@weasel-js/ui-input';
import { diagramContainerOf } from './containers/trait';
import { REORDER_FRAME, reorderFrame, type FramedReorderSlots } from './reorderFrame';
import type { DiagramSceneData } from './dataTypes';
import { createReorderContribution, createReorderPreset, slotsAlong, type ReorderOptions, type ReorderSlots } from './reorder';
import { carriedWith, reorderTargetOf, type ReorderTarget } from './reorderModel';

/** Alt and an arrow key: the selected member one place along. */
export const STEP_REORDER_ACTION_ID = 'diagram.stepReorder';

/** A reorderable cluster's or container's members in their new order. */
export interface ReorderChange {
  /** The cluster's or the container's id. */
  parent: string;
  order: readonly string[];
}

type DiagramScene = Scene<DiagramSceneData, 'main', RectPose>;

const sceneOf = (deps: ActionDeps | undefined) => deps?.scene as DiagramScene | undefined;

function targetAt(deps: ActionDeps | undefined, id: string | null | undefined): ReorderTarget | null {
  const scene = sceneOf(deps);
  if (scene === undefined || id == null) return null;
  const frames = new Map<string, ReturnType<typeof reorderFrame>>();
  return reorderTargetOf(scene as never, id, (m, holder) => {
    let frame = frames.get(holder);
    if (frame === undefined) {
      frame = reorderFrame(scene, holder);
      frames.set(holder, frame);
    }
    return frame.boundsOf(m);
  });
}

/** The members of the reorderable cluster or container a press at `at` carries
 *  one of, each with everything drawn with it, or `null` off any. `picked` is
 *  the member under the press, and `sequence` the cluster or container. */
export function clusterReorderSlots(deps: ActionDeps, at: Vec2): ReorderSlots | null {
  const scene = sceneOf(deps);
  const target = targetAt(deps, deps.nodeAtPoint?.(at));
  if (scene === undefined || target === null) return null;
  const { boundsOf, transform } = reorderFrame(scene, target.parent);
  if (transform?.toLocal === null) return null;
  const slots = slotsAlong(target.axis, target.members.map((m) => ({
    id: m,
    bounds: boundsOf(m) ?? { x: 0, y: 0, width: 0, height: 0 },
    carries: [...carriedWith(scene as never, m)],
  })));
  const framed: FramedReorderSlots = { ...slots, picked: target.member, sequence: target.parent };
  if (transform !== undefined && !transform.identity) framed[REORDER_FRAME] = transform;
  return framed;
}

const STEPS: readonly { key: string; role: string; axis: 'x' | 'y'; step: -1 | 1 }[] = [
  { key: 'ArrowUp', role: 'up', axis: 'y', step: -1 },
  { key: 'ArrowDown', role: 'down', axis: 'y', step: 1 },
  { key: 'ArrowLeft', role: 'left', axis: 'x', step: -1 },
  { key: 'ArrowRight', role: 'right', axis: 'x', step: 1 },
];

/** The order a step along `params` leaves the selected node's cluster in, or `null` where it moves nothing: off any
 *  reorderable cluster, along the other axis, or past either end. */
function stepPlan(deps: ActionDeps | undefined, params: Readonly<Record<string, unknown>> | undefined): ReorderChange | null {
  const target = targetAt(deps, deps?.operands?.get()[0]);
  if (target === null || params?.axis !== target.axis) return null;
  const { members, member } = target;
  const at = members.indexOf(member);
  const to = nudgeGap([at], params.step === -1 ? -1 : 1, members.length);
  return to === null ? null : { parent: target.parent, order: moveItems(members, [at], to) };
}

/** Steps the selected node's member one place toward the start (`-1`) or the end (`1`). */
export function createStepReorderAction(report: (change: ReorderChange) => void): Action {
  return {
    id: STEP_REORDER_ACTION_ID,
    label: 'Move along',
    group: 'diagram',
    defaultBinding: STEPS.map(({ key, role, axis, step }) => ({
      spec: { kind: 'key' as const, key, mods: { alt: true }, phase: BETWEEN_GESTURES },
      opts: { id: `${STEP_REORDER_ACTION_ID}.${role}`, params: { axis, step } },
    })),
    requires: ['scene', 'operands'],
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        const change = stepPlan(deps, params);
        if (change !== null) report(change);
      },
    },
    enabled: (deps, _at, _carried, params) => (stepPlan(deps, params) !== null ? true : ActionDisabledReason.NotApplicable),
  };
}

/** Whether `member` still reorders along the same axis in the cluster or container the drag picked it from, among the
 *  same members. Where they stand now does not matter. */
function stillStands(deps: ActionDeps, member: string, slots: ReorderSlots): boolean {
  const now = targetAt(deps, member);
  if (now === null || now.member !== member || now.parent !== slots.sequence || now.axis !== slots.axis) return false;
  const held = new Set(slots.items.map((i) => i.id));
  return now.members.length === held.size && now.members.every((m) => held.has(m));
}

/** The box of the container `parent`, which a drag of a member leaves to be moved out; `null` for a cluster, whose
 *  members have nowhere to go. */
function containerRegion(deps: ActionDeps, parent: string | undefined) {
  const scene = sceneOf(deps);
  const node = parent === undefined ? undefined : scene?.get(parent as never);
  if (scene === undefined || node === undefined || diagramContainerOf(node)?.role !== 'container') return null;
  return reorderFrame(scene, node.id).box;
}

const onBody = bodyPredicate((target) => target === 'selected-body' || target === 'unselected-body');

/** The reorder drag's options for a reorderable cluster or container: sliding, pressed on a node's body, and a
 *  container's member dragged out of the container's box handed to the move. */
function clusterReorderOptions(report: (change: ReorderChange) => void): ReorderOptions & { on: typeof onBody } {
  return {
    slots: clusterReorderSlots,
    requires: ['nodeAtPoint'],
    show: 'slide',
    on: onBody,
    region: (deps, _item, slots) => containerRegion(deps, slots.sequence),
    stands: (deps, item, slots) => stillStands(deps, item.id, slots),
    commit: ({ sequence, order }) => {
      if (sequence !== undefined) report({ parent: sequence, order });
    },
  };
}

/** The reorder drag and the step action, as an entry to pass in `ambient`. Beside the `move` feature the move takes
 *  every press first; {@link createClusterReorderPreset} is the form that works beside it. */
export function createClusterReorderContribution(report: (change: ReorderChange) => void): Contribution {
  const drag = createReorderContribution(clusterReorderOptions(report));
  return { ...drag, id: 'weasel-diagram-reorder', actions: [...(drag.actions ?? []), createStepReorderAction(report)] };
}

/** Everything `DiagramView` installs for `onReorder`, as a preset to pass in `features`: the reorder drag, tried
 *  ahead of the `move` feature's on the same press, and the step action. */
export function createClusterReorderPreset(report: (change: ReorderChange) => void): FeaturePreset {
  const id = 'weasel-diagram-reorder';
  const drag = createReorderPreset(clusterReorderOptions(report));
  const entry = { ...drag.ambient!({}), id };
  return { ...drag, id, actions: [...(drag.actions ?? []), createStepReorderAction(report)], ambient: () => entry };
}
