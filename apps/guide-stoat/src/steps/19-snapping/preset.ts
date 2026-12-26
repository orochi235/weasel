import type { FeaturePreset } from '@weasel-js/core';
import { insert } from '@weasel-js/editing/presets';
import { BoxInsert } from '../18-picking/BoxInsert';
import { connectPreset } from './connect';
import { BOX_PAINTER, GROUP_FACTORIES, LABEL_PAINTER } from '../18-picking/drawBox';
import { BOX_TOOL } from '../18-picking/tools';

/** Stoat's own preset: what a canvas needs to draw and make Stoat's boxes, turned on as one item in `features`. */
export const stoatPreset: FeaturePreset = {
  id: 'boxes',
  label: 'Boxes',
  // Painters for a box and its label, installed in the scene's registry while the canvas runs the preset.
  shapes: [BOX_PAINTER, LABEL_PAINTER],
  // The box tool, mounted on every canvas the preset is on.
  tools: [BOX_TOOL],
  // The kinds Stoat's `insert` dep builds. Without `box` here, the canvas leaves the box tool off.
  insertKinds: ['box'],
  // The data the kit's Group action gives a group it makes.
  insertNodeFactories: GROUP_FACTORIES,
  // Rendered inside the canvas, where it covers the `insert` dep the kit's `insert` preset sources.
  components: [BoxInsert],
  // The box tool binds the `insert` action, which this preset registers. Connecting comes with Stoat.
  includes: [insert, connectPreset],
};
