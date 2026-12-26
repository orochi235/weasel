import * as groups from '@weasel-js/editing/groups';
import { pref } from '@weasel-js/prefs';

/** Chapter 15's Arrange keymap, which every later step opens with A. */
export { ARRANGE } from '../15-keys/arrange';

/** A run of rows in a menu, set off from its neighbors by separators. */
const rows = (children: Parameters<typeof pref.group>[1]) => pref.group('', children);

/** The Arrange menu: a run of rows for each of the kit's arranging groups, with a row for every action registered in
 *  it. It names no action itself, so a canvas without `presets.swap` has no Swap row. A context menu draws the group
 *  as a submenu and the menu bar as a title, and A is its access letter on both. */
export const ARRANGE_ROWS = pref.group('Arrange', {
  structure: rows({ all: pref.actions(groups.structure) }),
  nudge: rows({ all: pref.actions(groups.nudge) }),
  reorder: rows({ all: pref.actions(groups.reorder) }),
  flip: rows({ all: pref.actions(groups.flip), swap: pref.actions(groups.swap) }),
  align: rows({ all: pref.actions(groups.align) }),
  distribute: rows({ all: pref.actions(groups.distribute) }),
}, { as: 'menu', access: 'a' });
