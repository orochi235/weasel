import type { MenuDef } from '@weasel-js/routing';
import { EDITOR_CONTEXT_MENUS } from '@weasel-js/editor';
import { MEASURE_ACTION_IDS } from '@weasel-js/measure';
import { pref } from '@weasel-js/prefs';

// --8<-- [start:selection-menu]
const ENTER = pref.group('', { path: pref.action('enterPathEdit'), text: pref.action('enterTextEdit') });

const EDITOR_SELECTION = EDITOR_CONTEXT_MENUS.find((m) => m.id === 'editor.selection')!.menu;

/** The editor's selection menu with draw's part: what a layer row offers. */
const SELECTION = { ...EDITOR_SELECTION, children: { ...EDITOR_SELECTION.children, enter: ENTER } };

/** What a measurement's layer row offers: commands on that measurement, which the row names as the `id` param. */
const MEASUREMENT = pref.group('', { delete: pref.action(MEASURE_ACTION_IDS.delete) });

/** WeaselDraw's context menus: its part of the editor's selection menu, which the editor's defaults lack, a
 *  layer row's, and a measurement row's. */
export const DRAW_MENUS: MenuDef[] = [
  { id: 'editor.selection', when: { bodyTarget: 'selected-body' }, menu: pref.group('', { enter: ENTER }) },
  { id: 'draw.layerRow', menu: SELECTION },
  { id: 'draw.measureRow', menu: MEASUREMENT },
];
// --8<-- [end:selection-menu]
