import { defineAction, type Action, type SelectionApi, type WorldPoint } from '@weasel-js/routing';
import type { SelectModifiers } from '@weasel-js/select';
import type { NodeId } from '@weasel-js/core';
import { extendPressLocked } from './extendPressLocked';
import { pressTarget, type PressTargetTree } from '@weasel-js/core/engine';
import { pressDecision, type PressTree } from './pressDecision';
import { pressRecords } from './pressRecords';
import type { DeferredClick } from './collapseDeferred';
import type {} from '@weasel-js/core';

type Between = (from: NodeId, to: NodeId) => readonly NodeId[];

export interface SelectPickOptions {
  /** The node under the point, before any group above it is considered. */
  pickHit: (world: WorldPoint, alt: boolean, selection: readonly string[], viewId?: string | null) => string | null;
  /** True when an extend press must leave the selection alone. */
  extendLocked: () => boolean;
  /** The tree the press reads. */
  tree: () => PressTree & PressTargetTree;
  /** What a range covers for a press inside `level`, or undefined to walk the selection's order. */
  rangeIn: (level: string | null, viewId?: string | null) => Between | undefined;
  /** Told the click the press held back for `selection`, with the modifiers it was classified with, or null. */
  pressed: (selection: SelectionApi, deferred: DeferredClick | null) => void;
}

/**
 * `select.pick` — classifies the press and updates the node selection.
 *
 * Bound to `pointerDown` rather than `click` on purpose: pressing an
 * unselected node must highlight it while the button is still down, and any
 * drag that follows has to start from the updated selection (both
 * `moveAction` and `cloneAction` read `selection.get()` in their `start`).
 */
export function createSelectPickAction(opts: SelectPickOptions): Action {
  return defineAction({
    id: 'select.pick',
    label: 'Select — pick under pointer',
    eligible: { capability: 'node.select' },
    requires: ['selection', 'enteredGroup'],
    invoker: {
      timing: 'immediate',
      run: (deps, p) => {
        const selection = deps.selection;
        if (!selection || !p?.world) return;
        const mods = p.mods ?? { alt: false, ctrl: false, meta: false, shift: false };
        const sel = selection.get();
        const hit = opts.pickHit(p.world, mods.alt, sel, p.viewId);
        // Kept before the selection changes, so a double-click enters what this press resolved (`group.enter`).
        if (p.pressId !== undefined) pressRecords.record(selection, { hit, pressId: p.pressId });
        if (hit === null) {
          opts.pressed(selection, null);
          return;
        }
        const entered = deps.enteredGroup?.get() ?? null;
        const tree = opts.tree();
        const top = pressTarget(tree, hit, entered);

        // `extendClickLocked` is an option rather than `Action.enabled` because it reads the press's
        // modifiers, and `enabled` is evaluated without them.
        const intent = selection.intentOf(mods);
        const locked = extendPressLocked(intent, mods.shift === true, opts.extendLocked);
        const press = pressDecision(top, sel, intent, locked, tree);
        if (press.applyNow) applyClickIn(selection, top as NodeId, mods, intent === 'range' ? opts.rangeIn(entered, p.viewId) : undefined);
        opts.pressed(selection, press.deferred === null ? null : { id: press.deferred, mods });
      },
    },
  });
}

/** `selection.applyClick`, handing it `between` only when there is one. */
export function applyClickIn(selection: SelectionApi, id: NodeId, mods: SelectModifiers, between: Between | undefined): void {
  if (between) selection.applyClick(id, mods, between);
  else selection.applyClick(id, mods);
}
