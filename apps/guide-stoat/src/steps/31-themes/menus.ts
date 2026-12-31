import type { MenuDef } from '@weasel-js/routing';
import * as groups from '@weasel-js/editing/groups';
import { pref, type PrefAlias } from '@weasel-js/prefs';
import { SHORTCUT_SHEET_ID } from '@weasel-js/ui/components/ShortcutSheet';
import { ARRANGE_ROWS } from '../28-menus/arrange';
import { PALETTE_ID } from './CommandDialogs';
import { PREFS_ID } from './Preferences';

/** A run of rows in a menu, set off from its neighbors by separators. */
const rows = (children: Parameters<typeof pref.group>[1]) => pref.group('', children);

/** Runs of rows that more than one menu shows. A row names a registered action, by its id or by its action group. */
const HISTORY = rows({ all: pref.actions(groups.history) });
const CLIPBOARD = rows({ all: pref.actions(groups.clipboard) });
const COPIES = rows({ duplicate: pref.action('duplicate'), delete: pref.action('delete') });

/** What a menu on a selection offers, whatever is selected. `ARRANGE_ROWS` is drawn `as: 'menu'`: here, a submenu. */
const SELECTION = { clipboard: CLIPBOARD, copies: COPIES, arrange: ARRANGE_ROWS };

/** Stoat's context menus. A request is answered by the first whose `when` matches what it landed on, so the menu for
 *  a box comes before the one for any selection. */
export const CONTEXT_MENUS: MenuDef[] = [
  // On a box, or a selection of nothing but boxes: Paint, which fills only boxes, ahead of the rest.
  {
    id: 'stoat.box',
    when: { bodyTarget: 'selected-body', bodyKind: 'box' },
    menu: pref.group('', { paint: pref.action('stoat.paint'), ...SELECTION }),
  },
  // On anything else that can be selected: a link, a picture, the lane, a group, or a mix of them.
  { id: 'stoat.selection', when: { bodyTarget: 'selected-body' }, menu: pref.group('', SELECTION) },
  // On the empty page or the workspace around it.
  {
    id: 'stoat.canvas',
    when: { bodyTarget: 'empty' },
    menu: pref.group('', {
      add: rows({
        paste: pref.action('clipboard.paste'), selectAll: pref.action('selectAll'), addBox: pref.action('stoat.addBox'),
      }),
      history: HISTORY,
    }),
  },
];

/** A second place for a leaf of another schema: the row draws that leaf's control, and reads and writes its value at
 *  the leaf's own path. A `name` left empty is the leaf's. */
const alias = (of: string, name = ''): PrefAlias => ({ kind: 'alias', name, description: '', default: undefined, of });

/** Stoat's menu bar: each group drawn `as: 'menu'` is a title, and `access` is the letter that opens it. The View
 *  menu's last rows are aliases into Stoat's preferences, so a row there edits the value the preferences dialog
 *  edits. An alias of a choice draws one row for each of its options, the chosen one checked. */
export const MENU_BAR = pref.group('Menu bar', {
  file: pref.group('File', {
    file: rows({ save: pref.action('stoat.save'), open: pref.action('stoat.open') }),
    prefs: rows({ preferences: pref.action(PREFS_ID) }),
  }, { as: 'menu', access: 'f' }),
  edit: pref.group('Edit', {
    history: HISTORY,
    clipboard: CLIPBOARD,
    copies: COPIES,
    add: rows({
      selectAll: pref.action('selectAll'), addBox: pref.action('stoat.addBox'), addPage: pref.action('stoat.addPage'),
    }),
    boxes: rows({ recolor: pref.action('stoat.recolor'), paint: pref.action('stoat.paint') }),
  }, { as: 'menu', access: 'e' }),
  // The context menus' Arrange rows, then Stoat's two commands on the group it opens with.
  arrange: pref.group('Arrange', {
    ...ARRANGE_ROWS.children,
    group: rows({ move: pref.action('stoat.moveGroup'), turn: pref.action('stoat.turnGroup') }),
  }, { as: 'menu', access: 'a' }),
  view: pref.group('View', {
    zoom: rows({ zoomIn: pref.action('stoat.zoomIn'), zoomOut: pref.action('stoat.zoomOut') }),
    whole: rows({ fitPage: pref.action('stoat.fitPage'), actualSize: pref.action('stoat.actualSize') }),
    pages: rows({ nextPage: pref.action('stoat.nextPage') }),
    snap: rows({ on: alias('snap.on'), toBoxes: alias('snap.toBoxes', 'Snap to other boxes') }),
    show: rows({ rulers: alias('rulers.visible'), accentEvery: alias('grid.accentEvery') }),
    mode: rows({ mode: alias('appearance.mode') }),
    density: rows({ density: alias('appearance.density') }),
  }, { as: 'menu', access: 'v' }),
  help: pref.group('Help', {
    commands: pref.action(PALETTE_ID), shortcuts: pref.action(SHORTCUT_SHEET_ID),
  }, { as: 'menu', access: 'h' }),
});
