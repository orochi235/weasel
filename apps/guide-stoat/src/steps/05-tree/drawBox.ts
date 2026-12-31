import { type NodeShapeEntry, type RectPose } from '@weasel-js/core';
import { commandFill, commandStroke, textCommand, type DrawCommand } from '@weasel-js/renderer';
import { roundRectPath } from '@weasel-js/geom';
import type { StoatData } from './model';

/** How far a box's corners round, in world units. */
const CORNER = 10;
/** The label's paint: a fill, as a node's would be. */
const LABEL_PAINT = { fill: { paint: { color: '#1f2933' } } };

/** The painter for Stoat's boxes: a rounded rect in the box's fill and stroke. */
export const BOX_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:box',
  matches: (node) => node.data.role === 'box',
  paint(node, pose) {
    if (node.data.role !== 'box') return [];
    const { x, y, width, height } = pose;
    const { fill, stroke } = node.data;
    const body: DrawCommand = {
      kind: 'path',
      path: roundRectPath(x, y, width, height, CORNER),
      fill: commandFill(fill, pose) ?? undefined,
      stroke: commandStroke(stroke, pose) ?? undefined,
    };
    return [body];
  },
};

/** The painter for a box's label: its text, centered in the label's own pose. */
export const LABEL_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:label',
  matches: (node) => node.data.role === 'label',
  paint(node, pose) {
    if (node.data.role !== 'label') return [];
    const { x, y, width, height } = pose;
    return [textCommand(x, y, node.data.text, { align: 'center' }, width, height, 'center', LABEL_PAINT)];
  },
};
