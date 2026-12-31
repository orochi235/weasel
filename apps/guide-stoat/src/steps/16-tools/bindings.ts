import { asNodeId } from '@weasel-js/core';
import { defineAction, type ActionsProp, type ImmediateParams } from '@weasel-js/routing';
import { clearSelectionAction } from '@weasel-js/editing';

/** Selects the node under a click, by the selection's click policy, so the modifiers held mean what they mean in
 *  the list. With nothing under the click it passes, and the dispatcher offers the click to the next binding.
 *  It has no binding of its own: the select tool binds it, so a click selects only while that tool is active. */
export const selectAction = defineAction<'stoat.select', ImmediateParams>({
  id: 'stoat.select',
  label: 'Select',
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

/** The actions Stoat adds to its canvas: its own select, and the kit's clear. The select tool binds both. */
export const ACTIONS: ActionsProp = {
  'stoat.select': selectAction,
  clearSelection: clearSelectionAction,
};
