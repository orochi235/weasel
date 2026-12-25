/**
 * The label edit that is not a drag: the Reset label command.
 */
import { ActionDisabledReason, type Action, type InvocationCtx, type AnyScene } from '@weasel-js/core';
import { deepEqual } from '@weasel-js/registry';
import { commitLabelToScene, type LabelEdit } from './moveLabelAction';
import { editableLabels } from './labelDragLayer';
import { LABEL_PLACEMENT } from './labelTrait';

/** The command that puts the selected edges' dragged labels back where they stood before they were dragged. */
export const RESET_LABEL_ACTION_ID = 'diagram.resetLabel';

const NO_MODIFIERS = { alt: false, shift: false, meta: false, ctrl: false };

/** The labels on `selected` edges that a drag has moved (`draggedFrom`) and an edit may touch, each with where it
 *  stood before: `null` for {@link LABEL_PLACEMENT}. */
function draggedLabels(scene: AnyScene | undefined, selected: readonly string[]): LabelEdit[] {
  if (scene === undefined || selected.length === 0) return [];
  const out: LabelEdit[] = [];
  for (const { labelId, edgeId, label: { draggedFrom } } of editableLabels(scene, new Set(selected))) {
    if (draggedFrom === undefined) continue;
    const { draggedFrom: _nested, ...origin } = draggedFrom;
    const placement = deepEqual(origin, LABEL_PLACEMENT, { undefinedAsAbsent: true }) ? null : origin;
    out.push({ labelId, edgeId, placement });
  }
  return out;
}

/** The `diagram.resetLabel` command: puts each selected edge's dragged label back where it stood
 *  before its first drag, in one history entry when they commit to the scene. */
export function createResetLabelAction(opts: {
  selected: () => readonly string[];
  commit?: (edit: LabelEdit, ctx: InvocationCtx) => void;
}): Action {
  const { commit = commitLabelToScene } = opts;
  return {
    id: RESET_LABEL_ACTION_ID,
    label: 'Reset label',
    group: 'diagram',
    requires: ['scene'],
    invoker: {
      timing: 'immediate',
      run(deps) {
        const edits = draggedLabels(deps.scene as never, opts.selected());
        const ctx = { world: { x: 0, y: 0 }, modifiers: NO_MODIFIERS, deps } as InvocationCtx;
        const all = () => { for (const edit of edits) commit(edit, ctx); };
        if (deps.scene === undefined) all();
        else deps.scene.batch('Reset label', all);
      },
    },
    enabled: (deps) =>
      draggedLabels(deps?.scene as never, opts.selected()).length > 0 ? true : ActionDisabledReason.NotApplicable,
  };
}
