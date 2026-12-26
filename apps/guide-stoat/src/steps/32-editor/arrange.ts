import * as groups from '@weasel-js/editing/groups';
import { menu, type MenuRuns } from '@weasel-js/editor';
import { pref } from '@weasel-js/prefs';

/** Chapter 15's Arrange keymap, which every later step opens with A. */
export { ARRANGE } from '../15-keys/arrange';

/** What the Arrange menu holds, as the frame's menu bar takes it: runs, each a group of rows set off from the next by
 *  a separator. A run here lists every action registered in one or two of the kit's arranging groups, and names no
 *  action itself, so a canvas without `presets.swap` has no Swap row. */
export const ARRANGE_RUNS: MenuRuns = {
  structure: pref.group('', { all: pref.actions(groups.structure) }),
  nudge: pref.group('', { all: pref.actions(groups.nudge) }),
  reorder: pref.group('', { all: pref.actions(groups.reorder) }),
  flip: pref.group('', { all: pref.actions(groups.flip), swap: pref.actions(groups.swap) }),
  align: pref.group('', { all: pref.actions(groups.align) }),
  distribute: pref.group('', { all: pref.actions(groups.distribute) }),
};

/** The same runs under a title, for a context menu to draw as a submenu. `menu` is the frame's builder for one title,
 *  which its menu bar calls for each of its own. */
export const ARRANGE_ROWS = menu('Arrange', ARRANGE_RUNS, 'a');
