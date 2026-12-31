import { type NodeShapeEntry, type RectPose } from '@weasel-js/core';
import { commandFill, commandStroke, textCommand, type DrawCommand } from '@weasel-js/renderer';
import { roundRectPath } from '@weasel-js/geom';
import type { Fill, Stroke } from '@weasel-js/paint';

/** What a box holds: its label, and the paint it is drawn in. */
export interface BoxData {
  label: string;
  fill: Fill;
  stroke: Stroke;
}

/** How far a box's corners round, in world units. */
const CORNER = 10;
/** The label's paint: a fill, as a node's would be. */
const LABEL_PAINT = { fill: { paint: { color: '#1f2933' } } };

/** The painter for Stoat's boxes: a rounded rect in the box's fill and stroke, and its label centered over it. */
export const BOX_PAINTER: NodeShapeEntry<BoxData, RectPose> = {
  id: 'stoat:box',
  matches: (node) => node.kind === 'mark',
  // It draws `data.label` itself, so the default painter lays no second label over it.
  drawsLabel: true,
  paint(node, pose) {
    const { x, y, width, height } = pose;
    const { label, fill, stroke } = node.data;
    const body: DrawCommand = {
      kind: 'path',
      path: roundRectPath(x, y, width, height, CORNER),
      fill: commandFill(fill, pose) ?? undefined,
      stroke: commandStroke(stroke, pose) ?? undefined,
    };
    const text = textCommand(x, y, label, { align: 'center' }, width, height, 'center', LABEL_PAINT);
    return [body, text];
  },
};
