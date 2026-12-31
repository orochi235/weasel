import type { FeaturePreset } from '@weasel-js/core';
import { insert } from '@weasel-js/editing/presets';
import { text } from '@weasel-js/text-tools/presets';
import { boxToolIn, type NewBoxPrefs } from '../23-containers/boxColors';
import { BoxInsert } from '../27-clipboard/BoxInsert';
import { connectPreset } from '../27-clipboard/connect';
import { BOX_PAINTER, GROUP_FACTORIES, LANE_PAINTER } from '../27-clipboard/drawBox';
import { LaneDrops } from '../25-followers/lane';
import { CONTEXT_MENUS } from './menus';
import { BOX_PROPERTIES, BOX_ROUTING } from '../25-followers/properties';
import { dropStencilAction } from './stencilDrop';
import { STENCIL_HANDLER } from './stencilHandler';
import { BOX_TOOL } from '../21-surfaces/tools';

/** Stoat's own preset: what a canvas needs to draw and make Stoat's boxes, turned on as one item in `features`. */
export const stoatPreset: FeaturePreset = {
  id: 'boxes',
  label: 'Boxes',
  // Painters for a box and a lane, installed in the scene's registry while the canvas runs the preset. A label is a
  // text node, which the kit's text preset paints.
  shapes: [BOX_PAINTER, LANE_PAINTER],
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
  // --8<-- [start:contributions]
  // Stoat's context menus, declared by every canvas the preset is on. Both canvases share one menu host, which counts
  // a def they both declare once.
  contributions: [{ id: 'stoat.menus', eligibility: { always: true }, menus: CONTEXT_MENUS }],
  // --8<-- [end:contributions]
  // Rendered inside the canvas. `BoxInsert` covers the `insert` dep the kit's `insert` preset sources, and
  // `LaneDrops` publishes which containers take a drop.
  components: [BoxInsert, LaneDrops],
  // The box tool binds the `insert` action, which this preset registers. Connecting comes with Stoat. The kit's text
  // preset paints the labels, and opens one in place on a double-click.
  includes: [insert, connectPreset, text],
};

/** Stoat's preset, its box tool passing the "New boxes" preferences in `prefs` as each box is drawn, as params of the
 *  insert: a rerun of the draw paints in the colors it recorded, not in preferences changed since. */
export function stoatPresetFor(prefs: NewBoxPrefs): FeaturePreset {
  return { ...stoatPreset, tools: [boxToolIn(BOX_TOOL, prefs)] };
}
