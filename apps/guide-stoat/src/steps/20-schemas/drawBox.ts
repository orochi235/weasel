import { inkReach, type InsertNodeFactories, type NodeShapeEntry, type RectPose } from '@weasel-js/core';
import { commandFill, commandStroke, textCommand, type DrawCommand } from '@weasel-js/renderer';
import { linePath, roundRectPath } from '@weasel-js/geom';
import { resolveFill, resolveStroke, type Stroke } from '@weasel-js/paint';
import type { GroupData, LinkData, StoatData } from '../18-picking/model';

/** The opening group's border: a thin dashed gray line around its box. */
export const GROUP_BORDER: Stroke = { paint: { color: '#8a94a6' }, width: 1, dash: [4, 3] };
/** The canvas's `group` insert factory, which the kit's Group action asks for a new group's data: the opening
 *  group's border. */
export const GROUP_FACTORIES: InsertNodeFactories = {
  group: () => ({ data: { role: 'group', border: GROUP_BORDER } satisfies GroupData }),
};

/** How far a box's corners round, in world units. */
const CORNER = 10;
/** The label's paint: a fill, as a node's would be. */
const LABEL_PAINT = { fill: { paint: { color: '#1f2933' } } };

const boxOutline = ({ x, y, width, height }: RectPose) => roundRectPath(x, y, width, height, CORNER);

/** The painter for Stoat's boxes: a rounded rect in the box's fill and stroke. */
export const BOX_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:box',
  matches: (node) => node.data.role === 'box',
  silhouette: (_node, pose) => boxOutline(pose),
  ink(node, _pose, ctx) {
    if (node.data.role !== 'box') return null;
    const stroke = resolveStroke(node.data.stroke);
    return {
      filled: resolveFill(node.data.fill) !== null,
      ...inkReach(stroke, ctx?.scale),
      ...(stroke === null ? {} : { stroke }),
    };
  },
  paint(node, pose) {
    if (node.data.role !== 'box') return [];
    const { fill, stroke } = node.data;
    const body: DrawCommand = {
      kind: 'path',
      path: boxOutline(pose),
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

/** A link's line width, in world units. */
const LINK_WIDTH = 2;
const LINK_STROKE: Stroke = { paint: { color: '#525252' }, width: LINK_WIDTH };

/** A link's line, corner to corner across its pose. */
function linkPath(data: LinkData, { x, y, width, height }: RectPose) {
  return data.rising
    ? linePath({ x, y: y + height }, { x: x + width, y })
    : linePath({ x, y }, { x: x + width, y: y + height });
}

/** The painter for a link. Its silhouette is the line and its ink is unfilled, so a press picks the link only on
 *  the line, within the canvas's pick tolerance, and passes through the empty box around it. */
export const LINK_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:link',
  matches: (node) => node.data.role === 'link',
  paint(node, pose) {
    if (node.data.role !== 'link') return [];
    return [{ kind: 'path', path: linkPath(node.data, pose), stroke: commandStroke(LINK_STROKE, pose) ?? undefined }];
  },
  silhouette: (node, pose) => (node.data.role === 'link' ? linkPath(node.data, pose) : null),
  ink: () => ({ filled: false, outset: LINK_WIDTH / 2, inset: LINK_WIDTH / 2 }),
};
