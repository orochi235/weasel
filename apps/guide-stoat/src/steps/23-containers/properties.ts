import type { NodePropertiesEntry, NodeRoutingEntry } from '@weasel-js/core';
import { pref } from '@weasel-js/prefs';

/** The kind a box's data routes to: the name its property schema is registered under. */
export const BOX_ROUTING: NodeRoutingEntry = {
  name: 'box',
  matches: (data) => (data as { role?: unknown } | undefined)?.role === 'box',
};

/** What the inspector edits on a box. A key is a whole path into the node, so each section's key adds nothing to
 *  the paths under it. A write to `pose.…` moves or sizes the box; a write to `data.…` repaints it. X and Y measure
 *  a length, so the inspector shows each in the units of the container the box is in. */
export const BOX_PROPERTIES: NodePropertiesEntry = {
  name: 'box',
  schema: pref.section('Box', {
    // --8<-- [start:place]
    place: pref.section('Place', {
      'pose.x': pref.number('X', 0, { description: "The box's left edge, in its parent's frame.", measure: 'position' }),
      'pose.y': pref.number('Y', 0, { description: "The box's top edge, in its parent's frame.", measure: 'position' }),
    }),
    // --8<-- [end:place]
    paint: pref.section('Paint', {
      // A gradient holds no color, so the field shows only while the fill is a solid color.
      'data.fill.paint.color': pref.color('Fill', '#ffffff', { showIf: { path: 'data.fill.paint.color' } }),
      'data.stroke.paint.color': pref.color('Stroke', '#000000', { showIf: { path: 'data.stroke.paint.color' } }),
      'data.stroke.width': pref.number('Stroke width', 2, { min: 0, max: 8, step: 0.5, control: 'slider' }),
    }),
  }),
};
