import type { FeaturePreset } from '@weasel-js/core';
import { createGroupEntryContribution } from '../tools/select/groupEntry';
import { selectToolsPreset } from './tools';
import { selectionPreset } from './selection';
import { areaSelectAction } from '../actions/select/areaSelect';
import { clearSelectionAction } from '../actions/select/clearSelection';
import { lassoSelectAction } from '../actions/lassoSelect/action';

/** The select and lasso tools: click, marquee, lasso, and clearing on an empty click; and entering a group on a
 *  double-click and leaving it on Escape. */
export const selectPreset: FeaturePreset = {
  id: 'select',
  label: 'Select',
  actions: [areaSelectAction, lassoSelectAction, clearSelectionAction],
  includes: [selectionPreset, selectToolsPreset],
  build: (ctx) => ({
    contributions: [createGroupEntryContribution({
      // The select tool's own picker, so a double-click enters the group its press selected.
      pickHit: (world, viewId) => {
        const { pickBest } = ctx.selectTool();
        if (!pickBest) return viewId == null ? ctx.pick.bestIn(world) : ctx.pick.bestIn(world, viewId);
        const selection = ctx.selection().get();
        return viewId == null ? pickBest(world, false, selection) : pickBest(world, false, selection, viewId);
      },
      tree: { getParent: (id) => ctx.adapter().getParent(id), getNode: (id) => ctx.adapter().getNode(id) },
      boxOf: (id) => ctx.pick.boundsOf(id),
    })],
  }),
};
