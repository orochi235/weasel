import {
  commandFill, commandStroke, roundRectPath, textCommand,
  type DrawCommand, type Fill, type ImageNodeData, type InsertNodeFactories, type NodeInkCtx, type NodeShapeEntry,
  type RectPose, type Stroke,
} from '@weasel-js/core';
import type { DiagramEdge, DiagramLabel, DiagramNode } from '@weasel-js/diagram';
import type { TextNodeData } from '@weasel-js/text-tools';
import type { ChartData } from './chart';
import { STOAT_FONT } from './fonts';
import type { LabelData } from './label';

// --8<-- [start:box-data]
/** A box: the paint it is drawn in. Its label is a child node of its own, a text node (`label.ts`). `diagram` makes
 *  it a participant of the diagram package: a node connectors run between and layout places. The large document's
 *  boxes have none. */
export interface BoxData {
  role: 'box';
  fill: Fill;
  stroke: Stroke;
  diagram?: DiagramNode;
  // --8<-- [end:box-data]
}
/** The backdrop: a plain filled rect, which the default painter draws. */
export interface BackdropData {
  role: 'backdrop';
  fill: Fill;
}
/** A group: the border the default painter draws around its box, and the panel it fills its box with under its
 *  children, which is also what it is drawn as while it is collapsed. A group the kit's Group action makes gets its
 *  role and border from `GROUP_FACTORIES`. A group is known by its `kind`, which any group has, so no field is
 *  required. */
export interface GroupData {
  role?: 'group';
  border?: Stroke;
  background?: Fill;
}
// --8<-- [start:edge-data]
/** A connector, as the diagram package makes one: its `dependsOn` names the two boxes, `diagram` says which port of
 *  each it runs from and how it is routed, and the kit's painter for derived paths draws the route in `stroke`. */
export interface EdgeData {
  role?: undefined;
  diagram: DiagramEdge;
  stroke: Stroke;
}
// --8<-- [end:edge-data]
// --8<-- [start:edge-label-data]
/** A connector's label: a text node of the kit's, carrying the diagram package's label trait, which places it on the
 *  connector's route. */
export interface EdgeLabelData extends TextNodeData {
  role?: undefined;
  diagram: DiagramLabel;
}
// --8<-- [end:edge-label-data]
/** A lane: a strip that lays out the boxes dropped into it. Its painter draws the title, because a child node would
 *  be laid out with the boxes. */
export interface LaneData {
  role: 'lane';
  title: string;
  fill: Fill;
  stroke: Stroke;
}
/** A picture: a dropped or pasted image, made by the kit's image handler. Its data is the kit's, with no role of
 *  Stoat's: core's built-in painter draws any node whose data holds `image.src`, which here is the file's bytes as a
 *  `data:` URI. */
export interface PictureData extends ImageNodeData {
  role?: undefined;
}
/** What any node in Stoat holds. `role` says which kind of thing it is. A page and the page run hold `undefined`, a
 *  chart's nodes hold the plot package's data, and a connector and its label the diagram package's, with no role. */
export type StoatData =
  | BoxData | LabelData | BackdropData | GroupData | EdgeData | EdgeLabelData | LaneData | PictureData | ChartData
  | undefined;

/** The opening group's border: a thin dashed gray line around its box. */
export const GROUP_BORDER: Stroke = { paint: { color: '#8a94a6' }, width: 1, dash: [4, 3] };
/** The canvas's `group` insert factory, which the kit's Group action asks for a new group's data: the opening
 *  group's border. */
export const GROUP_FACTORIES: InsertNodeFactories = {
  group: () => ({ data: { role: 'group', border: GROUP_BORDER } satisfies GroupData }),
};

/** How far a box's corners round, in world units. */
const CORNER = 10;

/** The device pixels across from which a box is drawn in full. Below it, a box is drawn as a block. */
export const FULL_FROM_PX = 12;

/** How far past its pose box a box's stroke can reach, in world units: the stroke's whole width, which covers a
 *  stroke centered on the edge and one drawn outside it. A width in screen pixels reaches farthest on the axis the
 *  view shrinks most. */
function strokeReach(stroke: Stroke, ctx: NodeInkCtx | undefined): number {
  const width = stroke.width ?? 1;
  if (typeof width === 'number') return width;
  const scale = ctx?.leastScale ?? ctx?.scale ?? 1;
  return scale > 0 ? width.px / scale : Infinity;
}

/** Whether a stroke puts anything down: it has a paint and a width above zero. */
function drawsStroke({ paint, width = 1 }: Stroke): boolean {
  return paint !== undefined && (typeof width === 'number' ? width : width.px) > 0;
}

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
  // Every pixel `paint` can put down: the pose box and the stroke's reach past it. A canvas that culls skips the box
  // when this misses the view, and the visibility index files the box by it.
  bounds(node, pose, ctx) {
    if (node.data?.role !== 'box') return null;
    const reach = strokeReach(node.data.stroke, ctx);
    if (!Number.isFinite(reach)) return null;
    return { x: pose.x - reach, y: pose.y - reach, width: pose.width + 2 * reach, height: pose.height + 2 * reach };
  },
  // Two ways to draw a box, by its size on screen. A box a few pixels across shows little but its outline's color, so
  // below `FULL_FROM_PX` it is one plain rect in that color, or in its fill's when it draws no outline: no corners to
  // round and no stroke to build.
  ladder: {
    rungs: [
      {
        id: 'block',
        fromPx: 0,
        paint(node, pose) {
          if (node.data?.role !== 'box') return [];
          const { x, y, width, height } = pose;
          const { fill: body, stroke } = node.data;
          const fill = commandFill(drawsStroke(stroke) ? { paint: stroke.paint } : body, pose);
          return [{ kind: 'path', path: { kind: 'rect', x, y, width, height }, ...(fill ? { fill } : {}) }];
        },
      },
      { id: 'full', fromPx: FULL_FROM_PX },
    ],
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

/** Stoat's own painters: what its preset installs in a scene's registry while a canvas runs it, and what an export
 *  registers there itself, since one may run with no canvas mounted. */
export const STOAT_PAINTERS = [BOX_PAINTER, LANE_PAINTER];
