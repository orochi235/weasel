import { asNodeId } from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { defineAction, type ActionsProp, type ImmediateParams } from '@weasel-js/routing';
import { clearSelectionAction } from '@weasel-js/editing';

// --8<-- [start:select-action]
/** Selects the node under a click, by the selection's click policy, so the modifiers held mean what they mean in
 *  the list. With nothing under the click it passes, and the dispatcher offers the click to the next binding. */
export const selectAction = defineAction<'stoat.select', ImmediateParams>({
  id: 'stoat.select',
  label: 'Select',
  // Any modifier may be held: the policy reads them, rather than the binding filtering on them.
  defaultBinding: [{ spec: { kind: 'click', mods: ANY_MODS }, opts: { id: 'stoat.select.click' } }],
  // `hitAt` is the dispatcher's own answer to what is under a point, so the action and the binding agree.
  requires: ['hitAt', 'selection'],
  invoker: {
    timing: 'immediate',
    run: (deps, p) => {
      const hit = p?.world ? deps.hitAt?.(p.world) : undefined;
      if (!hit?.id || !deps.selection) return 'pass';
      const mods = p?.mods ?? { alt: false, ctrl: false, meta: false, shift: false };
      deps.selection.applyClick(asNodeId(hit.id), mods);
      return undefined;
    },
  },
});
// --8<-- [end:select-action]

// --8<-- [start:actions]
/** The actions Stoat adds to its canvas: its own select, and the kit's clear, which has no binding of its own,
 *  given one on empty canvas. */
export const ACTIONS: ActionsProp = {
  'stoat.select': selectAction,
  clearSelection: {
    ...clearSelectionAction,
    defaultBinding: [{ spec: { kind: 'click', target: 'empty' }, opts: { id: 'stoat.clear.click' } }],
  },
};
// --8<-- [end:actions]
