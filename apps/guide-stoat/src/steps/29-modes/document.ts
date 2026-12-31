import { pathNode } from '@weasel-js/core';
import { ellipsePath, type Path } from '@weasel-js/geom';
import type { Fill, Stroke } from '@weasel-js/paint';

/** What a node holds beside its path: the paint the kit's path painter reads, where a path with no `fill` has none,
 *  and whether it is a connector, which its paint cannot say: an open pen path has no fill either. */
export interface PathProps {
  fill?: Fill | null;
  stroke?: Stroke | null;
  connector?: true;
}

/** A node's data: its geometry, in the node's own box, and the rest. */
export type PathData = PathProps & { path: Path };

/** A connector's stroke: the one the example opens with, and each one connect mode draws. */
const LINK_STROKE: Stroke = { paint: { color: '#555555' }, width: 4 };

/** A connector along the path `d`: what the example opens with, and what connect mode adds. */
export const connectorNode = (id: string, d: string) => (
  pathNode<PathProps, 'default'>(id, d, { connector: true, stroke: LINK_STROKE })
);

/** Whether a node is a connector, rather than a shape, a drawing, or a group. */
export const isConnector = (node: { data: PathData }): boolean => node.data.connector === true;

/** The first connector's curve as SVG path data: one cubic segment, from the box's right edge to the ellipse's left. */
export const LINK_D = 'M160 100 C270 100 270 225 380 225';

/** The scene the example opens with: Chapter 24's two shapes and the connector between them. */
export const INITIAL = [
  pathNode<PathProps, 'default'>('start', 'M40 60 H160 V140 H40 Z', {
    fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 },
  }),
  pathNode<PathProps, 'default'>('end', ellipsePath({ x: 380, y: 180, width: 140, height: 90 }), {
    fill: { paint: { color: '#a1d99b' } }, stroke: { paint: { color: '#31a354' }, width: 2 },
  }),
  connectorNode('link', LINK_D),
];
