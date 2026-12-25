import type { FeaturePreset } from '@weasel-js/core';
import { createGroupEntryContribution } from '../tools/select/groupEntry';
import { selectToolsPreset } from './tools';
import { canvasGroupBoxOf } from './groupBox';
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
      // Asked only where no select press was recorded at the double-click's press: entry otherwise follows the
      // press that selected, whichever select tool made it.
      pickHit: (world, viewId) => (viewId == null ? ctx.pick.bestIn(world) : ctx.pick.bestIn(world, viewId)),
      tree: { getParent: (id) => ctx.adapter().getParent(id), getNode: (id) => ctx.adapter().getNode(id) },
      boxOf: canvasGroupBoxOf(ctx),
    })],
  }),
};
