import type { Action, ActionDeps } from '@weasel-js/routing';
import { ActionDisabledReason } from '@weasel-js/routing';
import { type AnyScene, commitOps, type NodeId, reachesLocked, requiresOperands } from '@weasel-js/core';
import type { Measurement } from './measurement';
import { currentMeasureId, isMeasureOf, shownMeasureIds, shownMeasurement, type Measurements } from './measurements';
import { deleteMeasureOps, MEASURE_LABELS } from './measureEdits';
import { MEASURE_ACTION_IDS } from './actionIds';
import { selectionTransformAnswer, type SelectionTransform, transformSelection } from '@weasel-js/editing';

const MOVE_LABEL = 'Move by Measurement';
const ROTATE_LABEL = 'Rotate by Measurement';

/** The saved measurement shown now, its ends as shown, so a command acts on what the readout displays. None while
 *  a measure drag draws one: that is not a node yet, and acting on an older one would act on what is not shown. */
function current(deps: ActionDeps | undefined, ms: Measurements): { id: NodeId; m: Measurement } | null {
  const scene = deps?.scene as AnyScene | undefined;
  const shown = scene ? shownMeasurement(scene, ms) : null;
  return shown?.kind === 'node' ? { id: shown.id, m: shown.measurement } : null;
}

/** Enabled with a measurement `transform` reads as a change and a selection it changes, none of it locked. */
function transformable(ms: Measurements, transform: (m: Measurement) => SelectionTransform | null, label: string) {
  return (deps?: ActionDeps) => {
    const c = current(deps, ms);
    const t = c && transform(c.m);
    if (!t) return ActionDisabledReason.NotApplicable;
    const operands = requiresOperands(deps);
    return operands === true ? selectionTransformAnswer(deps!, t, label) : operands;
  };
}

const translation = (m: Measurement): SelectionTransform | null =>
  m.distance !== 0 ? { kind: 'translate', dx: m.dx, dy: m.dy } : null;
/** A measurement along the x axis turns nothing. The measurement reads counterclockwise-positive; the canvas turns
 *  clockwise-positive. */
const rotation = (m: Measurement): SelectionTransform | null =>
  m.distance !== 0 && m.angle !== 0 ? { kind: 'rotate', angle: -m.angle, pivot: 'union' } : null;

function moveBy(ms: Measurements): Action {
  return {
    id: MEASURE_ACTION_IDS.moveBy,
    label: MOVE_LABEL,
    group: 'measure',
    eligible: { capability: 'selection.transform' },
    requires: ['operands', 'scene', 'applyOps', 'geometryProjection', 'poseDescriptor', 'transformFollowers', 'view'],
    enabled: transformable(ms, translation, MOVE_LABEL),
    invoker: {
      timing: 'immediate',
      run: (deps) => {
        const c = current(deps, ms);
        const t = c && translation(c.m);
        if (t) transformSelection(deps, t, MOVE_LABEL);
      },
    },
  };
}

function rotateBy(ms: Measurements): Action {
  return {
    id: MEASURE_ACTION_IDS.rotateBy,
    label: ROTATE_LABEL,
    group: 'measure',
    eligible: { capability: 'selection.transform' },
    requires: ['operands', 'scene', 'applyOps', 'poseDescriptor', 'view', 'boundsIncludeStroke', 'drawnBoxes', 'transformFollowers'],
    enabled: transformable(ms, rotation, ROTATE_LABEL),
    invoker: {
      timing: 'immediate',
      run: (deps) => {
        const c = current(deps, ms);
        const t = c && rotation(c.m);
        if (t) transformSelection(deps, t, ROTATE_LABEL);
      },
    },
  };
}

/** Whether removing `ids` would reach a locked node, which disables a removal rather than throwing from it. */
const removesLocked = (deps: ActionDeps | undefined, ids: readonly NodeId[]): boolean =>
  reachesLocked(deps?.scene as never, ids);

/** The measurement a delete removes: the one its `id` param names, while that is one of `ms`'s, hidden or not;
 *  with no `id`, the current one. */
function deleted(deps: ActionDeps | undefined, ms: Measurements, params: Readonly<Record<string, unknown>> | undefined): NodeId | null {
  const id = params?.['id'];
  if (id === undefined) return current(deps, ms)?.id ?? null;
  const scene = deps?.scene as AnyScene | undefined;
  return typeof id === 'string' && scene && isMeasureOf(scene, ms, id as NodeId) ? id as NodeId : null;
}

function remove(ms: Measurements): Action {
  return {
    id: MEASURE_ACTION_IDS.delete,
    label: MEASURE_LABELS.delete,
    group: 'measure',
    requires: ['scene', 'applyOps', 'operands'],
    // Declining with nothing measured leaves Delete to the ambient `delete`.
    enabled: (deps, _at, _carried, params) => {
      const id = deleted(deps, ms, params);
      if (id === null) return ActionDisabledReason.NotApplicable;
      return removesLocked(deps, [id]) ? ActionDisabledReason.Locked : true;
    },
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const id = deleted(deps, ms, params);
        if (id === null || removesLocked(deps, [id])) return;
        const ops = deleteMeasureOps(deps.scene as AnyScene, [id], MEASURE_LABELS.delete);
        if (commitOps(deps, ops, MEASURE_LABELS.delete) && ms.picked.get() === id) ms.picked.set(null);
      },
    },
  };
}

function clearAll(ms: Measurements): Action {
  const all = (deps: ActionDeps | undefined) => {
    const scene = deps?.scene as AnyScene | undefined;
    return scene ? shownMeasureIds(scene, ms) : [];
  };
  return {
    id: MEASURE_ACTION_IDS.clear,
    label: MEASURE_LABELS.clear,
    group: 'measure',
    requires: ['scene', 'applyOps', 'operands'],
    enabled: (deps) => {
      const ids = all(deps);
      if (ids.length === 0) return ActionDisabledReason.NotApplicable;
      return removesLocked(deps, ids) ? ActionDisabledReason.Locked : true;
    },
    invoker: {
      timing: 'immediate',
      run: (deps) => {
        const ids = all(deps);
        if (ids.length === 0 || removesLocked(deps, ids)) return;
        const ops = deleteMeasureOps(deps.scene as AnyScene, ids, MEASURE_LABELS.clear);
        if (commitOps(deps, ops, MEASURE_LABELS.clear)) ms.picked.set(null);
      },
    },
  };
}

function unpick(ms: Measurements): Action {
  return {
    id: MEASURE_ACTION_IDS.unpick,
    label: 'Deselect Measurement',
    requires: ['scene'],
    // Declining with nothing picked, or a pick no longer drawn, leaves Escape to the ambient `escape`.
    enabled: (deps) => {
      const scene = deps?.scene as AnyScene | undefined;
      const picked = ms.picked.get();
      return scene && picked !== null && currentMeasureId(scene, ms) === picked ? true : ActionDisabledReason.NotApplicable;
    },
    invoker: { timing: 'immediate', run: () => ms.picked.set(null) },
  };
}

/**
 * The commands over a scene's measurements: move the content selection by
 * the current measurement's offset, or turn it about its center by the
 * measured angle — each one undo step Transform Again can repeat — delete the
 * current measurement, or the one an `id` param names, clear them all, and drop the pick. The current
 * measurement is the picked one, else the newest, with its ends as shown mid-edit. While a measure drag draws a
 * new one, which is what a readout shows, Move by, Rotate by, and Delete with no `id` are unavailable. All but
 * the pick's are in the `measure` group.
 */
export function measureCommands(ms: Measurements): Action[] {
  return [moveBy(ms), rotateBy(ms), remove(ms), clearAll(ms), unpick(ms)];
}
