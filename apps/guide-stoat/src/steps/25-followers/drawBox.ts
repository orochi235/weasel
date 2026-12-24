import {
  commandFill, commandStroke, roundRectPath, textCommand,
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
/** A link from one box to another. Its `dependsOn` names the two boxes and its path derives from them, so the data
 *  holds only the stroke the kit's painter for derived paths draws that path in. */
export interface LinkData {
  role: 'link';
  stroke: Stroke;
}
/** A lane: a strip that lays out the boxes dropped into it. Its painter draws the title, because a child node would
 *  be laid out with the boxes. */
export interface LaneData {
  role: 'lane';
  title: string;
  fill: Fill;
  stroke: Stroke;
}
/** What any node in Stoat holds. `role` says which kind of thing it is. A page and the page run hold `undefined`. */
export type StoatData = BoxData | LabelData | BackdropData | GroupData | LinkData | LaneData | undefined;

/** The opening group's border: a thin dashed gray line around its box. */
export const GROUP_BORDER: Stroke = { paint: { color: '#8a94a6' }, width: 1, dash: [4, 3] };
/** The canvas's `group` insert factory, which the kit's Group action asks for a new group's data: the opening
 *  group's border. */
export const GROUP_FACTORIES: InsertNodeFactories = {
  group: () => ({ data: { role: 'group', border: GROUP_BORDER } satisfies GroupData }),
};

/** How far a box's corners round, in world units. A link's end meets the same rounded outline. */
export const CORNER = 10;
/** The label's paint: a fill, as a node's would be. */
const LABEL_PAINT = { fill: { paint: { color: '#1f2933' } } };

/** The painter for Stoat's boxes: a rounded rect in the box's fill and stroke. */
export const BOX_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:box',
  matches: (node) => node.data?.role === 'box',
  paint(node, pose) {
    if (node.data?.role !== 'box') return [];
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
  matches: (node) => node.data?.role === 'label',
  paint(node, pose) {
    if (node.data?.role !== 'label') return [];
    const { x, y, width, height } = pose;
    return [textCommand(x, y, node.data.text, { align: 'center' }, width, height, 'center', LABEL_PAINT)];
  },
};

/** How far a lane's title sits in from its top-left corner, and the row it is centered in, in world units. */
const TITLE = { inset: 8, height: 20, size: 11 };

/** The painter for a lane: its body, and its title along the top edge. The boxes in it are its children, which
 *  paint over it. */
export const LANE_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:lane',
  matches: (node) => node.data?.role === 'lane',
  paint(node, pose) {
    if (node.data?.role !== 'lane') return [];
    const { x, y, width, height } = pose;
    const { title, fill, stroke } = node.data;
    const body: DrawCommand = {
      kind: 'path',
      path: roundRectPath(x, y, width, height, CORNER / 2),
      fill: commandFill(fill, pose) ?? undefined,
      stroke: commandStroke(stroke, pose) ?? undefined,
    };
    const text = textCommand(
      x + TITLE.inset, y, title, { fontSize: TITLE.size }, width - 2 * TITLE.inset, TITLE.height, 'center', LABEL_PAINT,
    );
    return [body, text];
  },
};
