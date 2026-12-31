import type { MenuDef } from '@weasel-js/routing';
import * as groups from '@weasel-js/editing/groups';
import {
  EDITOR_ACTIONS, EDITOR_MENU_TITLES, menu, menuRun, pageMenuFor,
  type MenuContributions, type MenuTitle,
} from '@weasel-js/editor';
import { pref, type PrefAlias } from '@weasel-js/prefs';
import { ARRANGE_ROWS, ARRANGE_RUNS } from '../32-editor/arrange';
import { PALETTE_ID } from '../32-editor/CommandDialogs';

/** Runs of rows that more than one menu shows. A row names a registered action, by its id or by its action group,
 *  and a group with no `as` draws its rows in line, set off by separators. */
const HISTORY = pref.group('', { all: pref.actions(groups.history) });
const CLIPBOARD = pref.group('', { all: pref.actions(groups.clipboard) });
const COPIES = pref.group('', { duplicate: pref.action('duplicate'), delete: pref.action('delete') });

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
  // On anything else that can be selected: a connector, a picture, the lane, a group, or a mix of them.
  { id: 'stoat.selection', when: { bodyTarget: 'selected-body' }, menu: pref.group('', SELECTION) },
  // On the empty page or the workspace around it.
  {
    id: 'stoat.canvas',
    when: { bodyTarget: 'empty' },
    menu: pref.group('', {
      add: pref.group('', {
        paste: pref.action('clipboard.paste'), selectAll: pref.action('selectAll'), addBox: pref.action('stoat.addBox'),
        addChart: pref.action('stoat.addChart'),
      }),
      history: HISTORY,
    }),
  },
];

/** A second place for a leaf of another schema: the row draws that leaf's control, and reads and writes its value at
 *  the leaf's own path. A `name` left empty is the leaf's. */
const alias = (of: string, name = ''): PrefAlias => ({ kind: 'alias', name, description: '', default: undefined, of });

/** The bar's titles: the frame's, in the frame's order, then Help, which the frame has no title for. A title nothing
 *  is filed under is left off, as Format is here. */
export const TITLES: readonly MenuTitle[] = [...EDITOR_MENU_TITLES, { key: 'help', title: 'Help', access: 'h' }];

/** What each title holds, filed under the title's key as runs. `menuRun` is a run of action rows by id. The View
 *  menu's last runs are aliases into Stoat's preferences, so a row there edits the value the preferences dialog edits.
 *  An alias of a choice draws one row for each of its options, the chosen one checked. */
export const MENUS: MenuContributions = {
  file: {
    document: menuRun({ new: 'stoat.new', open: 'stoat.open', openLarge: 'stoat.openLarge', save: 'stoat.save' }),
    // A run holding one row, Export, which opens a submenu of the three export commands.
    export: pref.group('', {
      export: menu('Export', {
        formats: menuRun({ svg: 'stoat.export.svg', png: 'stoat.export.png', pdf: 'stoat.export.pdf' }),
      }),
    }),
    // The frame's own command, which opens the frame's dialog.
    app: menuRun({ preferences: EDITOR_ACTIONS.preferences }),
  },
  edit: {
    history: HISTORY,
    clipboard: CLIPBOARD,
    copies: COPIES,
    add: menuRun({ selectAll: 'selectAll', addBox: 'stoat.addBox', addChart: 'stoat.addChart' }),
    boxes: menuRun({ recolor: 'stoat.recolor', paint: 'stoat.paint' }),
  },
  view: {
    zoom: menuRun({ zoomIn: 'stoat.zoomIn', zoomOut: 'stoat.zoomOut' }),
    whole: menuRun({ fitPage: 'stoat.fitPage', actualSize: 'stoat.actualSize' }),
    snap: pref.group('', { on: alias('snap.on'), toBoxes: alias('snap.toBoxes', 'Snap to other boxes') }),
    show: pref.group('', { rulers: alias('rulers.visible'), accentEvery: alias('grid.accentEvery') }),
    large: pref.group('', {
      cull: alias('large.cull'), collapse: alias('large.collapse'), readout: alias('large.readout'),
    }),
    mode: pref.group('', { mode: alias('appearance.mode') }),
    density: pref.group('', { density: alias('appearance.density') }),
  },
  // The context menus' Arrange runs, then Stoat's two commands on the group it opens with, then Auto layout.
  arrange: {
    ...ARRANGE_RUNS,
    group: menuRun({ move: 'stoat.moveGroup', turn: 'stoat.turnGroup' }),
    layout: menuRun({ autoLayout: 'stoat.autoLayout' }),
  },
  // The frame's Page menu: Add Page and Delete Page, then Previous Page and Next Page.
  page: pageMenuFor(),
  help: { all: menuRun({ commands: PALETTE_ID, shortcuts: EDITOR_ACTIONS.shortcuts }) },
};
