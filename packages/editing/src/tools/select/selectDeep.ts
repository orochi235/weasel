import { defineAction, type Action, type SelectionApi, type WorldPoint } from '@weasel-js/routing';
import type { NodeId } from '@weasel-js/core';
import { extendPressLocked } from './extendPressLocked';
import { pressRecords } from './pressRecords';
import type {} from '@weasel-js/core';

export interface SelectDeepOptions {
  /** The node under the point, past every group. Locked nodes are the
   *  picker's to skip, as they are for `select.pick`. */
  pickHit: (world: WorldPoint, alt: boolean, selection: readonly string[], viewId?: string | null) => string | null;
  /** True when an extend press must leave the selection alone. */
  extendLocked: () => boolean;
  /** Called once the press is handled, so a deferral an earlier press left `selection` cannot fire on release. */
  settled: (selection: SelectionApi) => void;
  /** What a range to `hit` covers, or undefined to walk the selection's own order. */
  rangeAt?: (hit: string, viewId?: string | null) => ((from: NodeId, to: NodeId) => readonly NodeId[]) | undefined;
}

/**
 * `select.deep` — selects the node under the point itself, not the outermost
 * group above it; with Shift it applies the click the way the selection's keys read Shift, a range
 * covering what `rangeAt` gives. Bound to Mod+Alt-press (Cmd or Ctrl) by `createPickerSelectTool`, ahead of `select.pick`.
 */
export function createSelectDeepAction(opts: SelectDeepOptions): Action {
  return defineAction({
    id: 'select.deep',
    label: 'Select — pick past groups',
    eligible: { capability: 'node.select' },
    requires: ['selection'],
    invoker: {
      timing: 'immediate',
      run: (deps, p) => {
        const selection = deps.selection;
        if (!selection || !p?.world) return;
        // The deep chord is Mod+Alt, so only Shift is left to say how the click applies.
        const mods = { ctrl: false, meta: false, shift: p.mods?.shift === true };
        const hit = opts.pickHit(p.world, false, selection.get(), p.viewId);
        // Replaces the last press's record, so an earlier `select.pick` at this point cannot answer for this press.
        if (p.pressId !== undefined) pressRecords.record(selection, { hit, pressId: p.pressId });
        opts.settled(selection);
        const intent = selection.intentOf(mods);
        if (hit === null || extendPressLocked(intent, mods.shift, opts.extendLocked)) return;
        const between = intent === 'range' ? opts.rangeAt?.(hit, p.viewId) : undefined;
        if (between) selection.applyClick(hit as NodeId, mods, between);
        else selection.applyClick(hit as NodeId, mods);
      },
    },
  });
}
