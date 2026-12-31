import { VIEW_TOOLS } from '@weasel-js/core';
import { defineTool, toolSet } from '@weasel-js/routing';
import { INSERT_DRAG_MODS, SELECT_TOOLS } from '@weasel-js/editing';
import { icon } from '../../icons.gen';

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

// --8<-- [start:stoat-tools]
/** The palette's tools, in order: the kit's select and lasso, Stoat's box, and core's hand. Each member is a set
 *  named for the presentation group its tools sit in, so the palette lays its groups out in this order. */
export const STOAT_TOOLS = toolSet<string>('stoat', [SELECT_TOOLS, toolSet('shape', ['box']), VIEW_TOOLS]);
// --8<-- [end:stoat-tools]
