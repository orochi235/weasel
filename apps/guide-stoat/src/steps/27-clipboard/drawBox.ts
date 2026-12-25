import {
  commandFill, commandStroke, roundRectPath, textCommand,
  type DrawCommand, type InsertNodeFactories, type NodeShapeEntry, type RectPose,
  type Stroke,
} from '@weasel-js/core';
import { STOAT_FONT } from '../26-text/fonts';
import type { GroupData, StoatData } from './model';

/** The opening group's border: a thin dashed gray line around its box. */
export const GROUP_BORDER: Stroke = { paint: { color: '#8a94a6' }, width: 1, dash: [4, 3] };
/** The canvas's `group` insert factory, which the kit's Group action asks for a new group's data: the opening
 *  group's border. */
export const GROUP_FACTORIES: InsertNodeFactories = {
  group: () => ({ data: { role: 'group', border: GROUP_BORDER } satisfies GroupData }),
};

/** How far a box's corners round, in world units. */
export const CORNER = 10;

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

/** How far a lane's title sits in from its top-left corner, and the row it is centered in, in world units. */
const TITLE = { inset: 8, height: 20 };
/** The title's typography, in the family Stoat registers, and its paint: a fill, as a node's would be. */
const TITLE_STYLE = { fontFamily: STOAT_FONT, fontSize: 11 };
const TITLE_PAINT = { fill: { paint: { color: '#1f2933' } } };

/** The painter for a lane: its body, and its title along the top edge, a text command built from one string. The
 *  boxes in it are its children, which paint over it. */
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
      x + TITLE.inset, y, title, TITLE_STYLE, width - 2 * TITLE.inset, TITLE.height, 'center', TITLE_PAINT,
    );
    return [body, text];
  },
};
