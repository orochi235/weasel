import { VIEW_TOOLS } from '@weasel-js/core';
import { defineTool, toolSet } from '@weasel-js/routing';
import { cursorFor } from '@weasel-js/cursor';
import { INSERT_DRAG_MODS, SELECT_TOOLS } from '@weasel-js/editing';
import { pref } from '@weasel-js/prefs';
import { icon } from '../../icons.gen';

/** The box tool's options: params of the `insert` action, which the canvas lays under the binding's own while the
 *  box tool is the live one. The group's name titles the last-operation panel after a box is drawn. */
export const BOX_OPTIONS = pref.group('Draw box', {
  label: pref.string('Label', 'Drawn', { description: "The text a new box's label holds." }),
  strokeWidth: pref.number('Stroke width', 2, {
    description: 'How thick a new box is outlined, in world units.',
    min: 1, max: 8, step: 1, control: 'slider',
  }),
});

// --8<-- [start:box-tool]
/** Stoat's box tool: a drag runs the kit's `insert` action for the kind `box`, which Stoat's `insert` dep builds. Its
 *  cursor is the kit's own, the crosshair with the rectangle mark, and its glyph is Stoat's: a bare name is one this
 *  app draws, `guide-stoat:box`. */
export const BOX_TOOL = defineTool({
  id: 'box',
  keybinding: { key: 'R' },
  capabilities: ['shape.create'],
  cursor: cursorFor('crosshair', { mark: 'rect', fallback: 'crosshair' }),
  presentation: { label: 'Box', icon: icon('box'), group: 'shape' },
  options: { actionId: 'insert', prefs: BOX_OPTIONS },
  bindings: [
    { spec: { kind: 'drag', mods: INSERT_DRAG_MODS }, actionId: 'insert', opts: { id: 'box.drag', params: { kind: 'box' } } },
  ],
});
// --8<-- [end:box-tool]

/** The palette's tools, in order: the kit's select and lasso, Stoat's box, and core's hand. Each member is a set
 *  named for the presentation group its tools sit in, so the palette lays its groups out in this order. */
export const STOAT_TOOLS = toolSet<string>('stoat', [SELECT_TOOLS, toolSet('shape', ['box']), VIEW_TOOLS]);
