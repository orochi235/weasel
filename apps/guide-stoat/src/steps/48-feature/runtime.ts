import type { FeaturePreset } from '@weasel-js/core';
import { TEXT_PAINTER } from '@weasel-js/text-tools';
import { STOAT_PAINTERS } from '../36-large/drawBox';

/** The runtime half of Stoat's boxes: what showing a Stoat document takes, and nothing that edits one. Stoat's
 *  painters draw a box and a lane, and the kit's text painter draws a box's label, which is a text node. A player
 *  turns on this preset and no other of Stoat's. */
export const stoatRuntime: FeaturePreset = {
  id: 'stoat.boxes',
  label: 'Boxes',
  shapes: [...STOAT_PAINTERS, TEXT_PAINTER],
};
