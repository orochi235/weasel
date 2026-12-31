import type { FeaturePreset } from '@weasel-js/core';
import { insert } from '@weasel-js/editing/presets';
import { plotMarkOf } from '@weasel-js/plot';
import { isTextData } from '@weasel-js/text';
import { createTextPreset } from '@weasel-js/text-tools';
import { boxToolIn, type NewBoxPrefs } from '../23-containers/boxColors';
import { BoxInsert } from './BoxInsert';
import { chartPreset } from './chart';
import { connectPreset } from '../36-large/connect';
import { GROUP_FACTORIES, STOAT_PAINTERS } from '../36-large/drawBox';
import { LaneDrops } from './lane';
import { CONTEXT_MENUS } from './menus';
import { BOX_PROPERTIES, BOX_ROUTING } from '../25-followers/properties';
import { dropStencilAction } from './stencilDrop';
import { STENCIL_HANDLER } from './stencilHandler';
import { BOX_TOOL } from '../32-editor/tools';

// --8<-- [start:text-preset]
/** The kit's text preset, opening only text that is not a chart's. A chart's text is compiled from its spec, so an
 *  edit to a mark's own text would be lost at the chart's next edit. */
const text = createTextPreset({ editor: { isText: (data) => isTextData(data) && plotMarkOf({ data }) === null } });
// --8<-- [end:text-preset]

/** Stoat's own preset: what a canvas needs to draw and make Stoat's boxes, turned on as one item in `features`. */
export const stoatPreset: FeaturePreset = {
  id: 'boxes',
  label: 'Boxes',
  // Painters for a box and a lane, installed in the scene's registry while the canvas runs the preset. A label is a
  // text node, which the kit's text preset paints.
  shapes: STOAT_PAINTERS,
  // A box routes as the kind `box`, and the inspector edits that kind with its property schema.
  routing: [BOX_ROUTING],
  properties: [BOX_PROPERTIES],
  // The box tool, mounted on every canvas the preset is on.
  tools: [BOX_TOOL],
  // The kinds Stoat's `insert` dep builds. Without `box` here, the canvas leaves the box tool off.
  insertKinds: ['box'],
  // The data the kit's Group action gives a group it makes.
  insertNodeFactories: GROUP_FACTORIES,
  // Registered on every canvas the preset is on, with its binding: a stencil carried over the canvas lands a box.
  actions: [dropStencilAction],
  // Tried beside the kit's content handlers when anything arrives on the canvas: a stencil handed over as content.
  contentHandlers: [STENCIL_HANDLER],
  // Stoat's context menus, declared by every canvas the preset is on. Both canvases share one menu host, which counts
  // a def they both declare once.
  contributions: [{ id: 'stoat.menus', eligibility: { always: true }, menus: CONTEXT_MENUS }],
  // Rendered inside the canvas. `BoxInsert` covers the `insert` dep the kit's `insert` preset sources, and
  // `LaneDrops` publishes which containers take a drop.
  components: [BoxInsert, LaneDrops],
  // --8<-- [start:includes]
  // The box tool binds the `insert` action, which this preset registers. Connecting comes with Stoat. The kit's text
  // preset paints the labels, and opens one in place on a double-click. Charts are edited by dragging their marks.
  includes: [insert, connectPreset, text, chartPreset],
  // --8<-- [end:includes]
};

/** Stoat's preset, its box tool passing the "New boxes" preferences in `prefs` as each box is drawn, as params of the
 *  insert: a rerun of the draw paints in the colors it recorded, not in preferences changed since. */
export function stoatPresetFor(prefs: NewBoxPrefs): FeaturePreset {
  return { ...stoatPreset, tools: [boxToolIn(BOX_TOOL, prefs)] };
}
