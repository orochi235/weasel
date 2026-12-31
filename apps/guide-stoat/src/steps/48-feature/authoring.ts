import { type FeaturePreset } from '@weasel-js/core';
import { toolSet } from '@weasel-js/routing';
import { clampMinSize } from '@weasel-js/editing';
import { insert } from '@weasel-js/editing/presets';
import { BoxInsert } from '../47-diagram/BoxInsert';
import { BOX_PROPERTIES, BOX_ROUTING } from '../25-followers/properties';
import { BOX_TOOL } from '../32-editor/tools';
import { BOX_CENTERS } from './centers';
import { stoatRuntime } from './runtime';

// --8<-- [start:min-size]
/** Stoat's resize behavior since Chapter 14: no box shrinks past 60 by 40 world units. */
const MIN_SIZE = clampMinSize({ minWidth: 60, minHeight: 40 });
// --8<-- [end:min-size]

// --8<-- [start:box-tools]
/** The feature's tools as a set named for the palette group they sit in, for an app's palette to include. */
export const BOX_TOOLS = toolSet('shape', [BOX_TOOL.id], { label: 'Boxes' });
// --8<-- [end:box-tools]

// --8<-- [start:stoat-feature]
/** Stoat's boxes as one feature: the runtime half, and everything that edits a box. A composer turns on this preset
 *  and gets both; a player turns on `stoatRuntime` alone. */
export const stoatFeature: FeaturePreset = {
  id: 'stoat.boxes.edit',
  label: 'Box editing',
  // The box tool binds the kit's `insert` action, which `insert` registers. The runtime half comes along.
  includes: [insert, stoatRuntime],
  // --8<-- [start:box-kind]
  // The rest of the box kind: the kind a box routes as, what an inspector edits on it, and the kind its `insert`
  // dep builds, without which the canvas leaves the box tool off.
  routing: [BOX_ROUTING],
  properties: [BOX_PROPERTIES],
  insertKinds: ['box'],
  // --8<-- [end:box-kind]
  // The box tool, mounted on every canvas the feature is on.
  tools: [BOX_TOOL],
  // --8<-- [start:resize-behaviors]
  // Folded into every resize on the canvas, after the canvas's own.
  resizeBehaviors: [MIN_SIZE],
  // --8<-- [end:resize-behaviors]
  // Rendered inside the canvas: Stoat's `insert` dep.
  components: [BoxInsert],
  // Asked by every snap session on the canvas, beside the canvas's own sources.
  snapSources: [BOX_CENTERS],
};
// --8<-- [end:stoat-feature]
