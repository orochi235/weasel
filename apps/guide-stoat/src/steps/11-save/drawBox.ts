import {
  commandFill, commandStroke, inkReach, resolveFill, resolveStroke, roundRectPath, textCommand,
  type DrawCommand, type Fill, type InsertNodeFactories, type NodeShapeEntry, type RectPose, type Stroke,
} from '@weasel-js/core';

/** A box: the paint it is drawn in. Its label is a child node of its own. */
export interface BoxData {
  role: 'box';
  fill: Fill;
  stroke: Stroke;
}
/** A box's label: a part of the box, drawn centered in the pose it is given. */
export interface LabelData {
  role: 'label';
  text: string;
}
/** The backdrop: a plain filled rect, which the default painter draws. */
export interface BackdropData {
  role: 'backdrop';
  fill: Fill;
}
/** A group: the border the default painter draws around its box. A group the kit's Group action makes gets both
 *  fields from `GROUP_FACTORIES`. A group is known by its `kind`, which any group has, so neither is required. */
export interface GroupData {
  role?: 'group';
  border?: Stroke;
}
/** What any node in Stoat holds. `role` says which kind of thing it is. */
export type StoatData = BoxData | LabelData | BackdropData | GroupData;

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
