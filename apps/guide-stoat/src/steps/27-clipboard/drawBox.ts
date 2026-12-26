import {
  commandFill, commandStroke, inkReach, resolveFill, resolveStroke, roundRectPath, textCommand,
  type DrawCommand, type Fill, type InsertNodeFactories, type NodeInk, type NodeInkCtx, type NodeShapeEntry,
  type RectPose, type Stroke,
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
/** A box's outline, which it is drawn and picked by alike. */
const boxOutline = ({ x, y, width, height }: RectPose) => roundRectPath(x, y, width, height, CORNER);
/** A lane's outline, rounded half as far as a box's, which it is drawn and picked by alike. */
const laneOutline = ({ x, y, width, height }: RectPose) => roundRectPath(x, y, width, height, CORNER / 2);

const boxOutline = ({ x, y, width, height }: RectPose) => roundRectPath(x, y, width, height, CORNER);
const laneOutline = ({ x, y, width, height }: RectPose) => roundRectPath(x, y, width, height, CORNER / 2);

/** How a body painted in `fill` and `stroke` inks its outline, for picking: its interior only while it has a fill. */
function bodyInk(fill: Fill, stroke: Stroke, ctx: NodeInkCtx | undefined): NodeInk {
  const resolved = resolveStroke(stroke);
  return {
    filled: resolveFill(fill) !== null,
    ...inkReach(resolved, ctx?.scale),
    ...(resolved === null ? {} : { stroke: resolved }),
  };
}

/** The painter for Stoat's boxes: a rounded rect in the box's fill and stroke. A press picks that rounded rect as it
 *  is inked, so it passes through the corners, and through the interior of a box with no fill. */
export const BOX_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:box',
  matches: (node) => node.data?.role === 'box',
  silhouette: (_node, pose) => boxOutline(pose),
  ink: (node, _pose, ctx) => (node.data?.role === 'box' ? bodyInk(node.data.fill, node.data.stroke, ctx) : null),
  paint(node, pose) {
    if (node.data?.role !== 'box') return [];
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

/** How far a lane's title sits in from its top-left corner, and the row it is centered in, in world units. */
const TITLE = { inset: 8, height: 20 };
/** The title's typography, in the family Stoat registers, and its paint: a fill, as a node's would be. */
const TITLE_STYLE = { fontFamily: STOAT_FONT, fontSize: 11 };
const TITLE_PAINT = { fill: { paint: { color: '#1f2933' } } };

/** The painter for a lane: its body, and its title along the top edge, a text command built from one string. The
 *  boxes in it are its children, which paint over it. A press picks the body as a box's is picked. */
export const LANE_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:lane',
  matches: (node) => node.data?.role === 'lane',
  silhouette: (_node, pose) => laneOutline(pose),
  ink: (node, _pose, ctx) => (node.data?.role === 'lane' ? bodyInk(node.data.fill, node.data.stroke, ctx) : null),
  paint(node, pose) {
    if (node.data?.role !== 'lane') return [];
    const { x, y, width } = pose;
    const { title, fill, stroke } = node.data;
    const body: DrawCommand = {
      kind: 'path',
      path: laneOutline(pose),
      fill: commandFill(fill, pose) ?? undefined,
      stroke: commandStroke(stroke, pose) ?? undefined,
    };
    const text = textCommand(
      x + TITLE.inset, y, title, TITLE_STYLE, width - 2 * TITLE.inset, TITLE.height, 'center', TITLE_PAINT,
    );
    return [body, text];
  },
};
