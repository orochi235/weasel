import { VIEW_TOOLS, type Tool } from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import { defineTool, toolSet } from '@weasel-js/routing';
import { INSERT_DRAG_MODS } from '@weasel-js/editing';
import { icon } from '../../icons.gen';

/** Stoat's select tool: Chapter 13's two clicks, live only while it is the active tool. Its presentation is what a
 *  palette draws: a label, a glyph named in the package that draws it, and the group its button sits in. */
export const SELECT_TOOL = defineTool({
  id: 'select',
  keybinding: { key: 'V' },
  presentation: { label: 'Select', icon: icon('editing:select'), group: 'select' },
  bindings: [
    // Any modifier may be held: the selection's click policy reads them.
    { spec: { kind: 'click', mods: ANY_MODS }, actionId: 'stoat.select', opts: { id: 'select.click' } },
    { spec: { kind: 'click', target: 'empty' }, actionId: 'clearSelection', opts: { id: 'select.clear' } },
  ],
});

/** Stoat's box tool: a drag runs the kit's `insert` action for the kind `box`, which Stoat's `insert` dep builds. */
export const BOX_TOOL = defineTool({
  id: 'box',
  keybinding: { key: 'R' },
  capabilities: ['shape.create'],
  cursor: 'crosshair',
  presentation: { label: 'Box', icon: icon('editing:rect'), group: 'shape' },
  bindings: [
    { spec: { kind: 'drag', mods: INSERT_DRAG_MODS }, actionId: 'insert', opts: { id: 'box.drag', params: { kind: 'box' } } },
  ],
});

/** The tools each canvas mounts: Stoat's two, and core's hand, which `true` asks for by its id. */
export const TOOLS: Record<string, Tool | true> = { select: SELECT_TOOL, box: BOX_TOOL, hand: true };

/** The palette's tools, in order. A set names tools by id, never holding them, and a member may be a set: each of
 *  these is named for the presentation group its tools sit in, so the palette lays its groups out in this order. */
export const STOAT_TOOLS = toolSet<string>('stoat', [toolSet('select', ['select']), toolSet('shape', ['box']), VIEW_TOOLS]);
