import { pathNode } from '@weasel-js/core';
import { ellipsePath, type Path } from '@weasel-js/geom';
import type { Fill, Stroke } from '@weasel-js/paint';

/** What a node holds beside its path: the paint the kit's path painter reads. A path with no `fill` has none. */
export interface PathPaint {
  fill?: Fill | null;
  stroke?: Stroke | null;
}

/** A node's data: its geometry, in the node's own box, and its paint. */
export type PathData = PathPaint & { path: Path };

// --8<-- [start:link-d]
/** The connector's curve as SVG path data: one cubic segment, from the box's right edge to the ellipse's left. */
export const LINK_D = 'M160 100 C270 100 270 225 380 225';

/** The scene the example opens with. `pathNode` puts each path in `data.path` and poses the node at its bounds. */
export const INITIAL = [
  // A path from SVG path data: four straight segments, closed.
  pathNode<PathPaint, 'default'>('start', 'M40 60 H160 V140 H40 Z', {
    fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 },
  }),
  // A path from a builder: four cubic segments inscribed in a rect.
  pathNode<PathPaint, 'default'>('end', ellipsePath({ x: 380, y: 180, width: 140, height: 90 }), {
    fill: { paint: { color: '#a1d99b' } }, stroke: { paint: { color: '#31a354' }, width: 2 },
  }),
  // An open path: a stroke and no fill.
  pathNode<PathPaint, 'default'>('link', LINK_D, { stroke: { paint: { color: '#555555' }, width: 4 } }),
];
// --8<-- [end:link-d]
