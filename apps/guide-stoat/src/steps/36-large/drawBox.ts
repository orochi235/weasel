import {
  type InsertNodeFactories, type NodeInkCtx, type NodePaintCtx, type NodeShapeEntry, type RectPose,
} from '@weasel-js/core';
import { commandFill, commandStroke, textCommand, type DrawCommand } from '@weasel-js/renderer';
import { roundRectPath, type FramedRect as Bounds } from '@weasel-js/geom';
import { tryParseColor, type Paint, type Stroke } from '@weasel-js/paint';
import { textLineBounds } from '@weasel-js/text';
import { STOAT_FONT } from '../26-text/fonts';
import type { GroupData, StoatData } from './model';

/** The opening group's border: a thin dashed gray line around its box. */
export const GROUP_BORDER: Stroke = { paint: { color: '#8a94a6' }, width: 1, dash: [4, 3] };
/** The canvas's `group` insert factory, which the kit's Group action asks for a new group's data: the opening
 *  group's border. */
export const GROUP_FACTORIES: InsertNodeFactories = {
  group: () => ({ data: { role: 'group', border: GROUP_BORDER } satisfies GroupData }),
};

/** How far a box's corners round, in world units. A link's end meets the same rounded outline. */
export const CORNER = 10;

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

/** Whether a paint puts anything down: there is one, its opacity is above zero, and a solid one's color has alpha. */
function paintShows(paint: Paint | undefined): boolean {
  if (!paint || (paint.opacity ?? 1) <= 0) return false;
  return !('color' in paint) || (tryParseColor(paint.color)?.[3] ?? 1) > 0;
}

/** A box `pose` grown by `reach` on every side. */
function grown(pose: Bounds, reach: number): Bounds {
  return { x: pose.x - reach, y: pose.y - reach, width: pose.width + 2 * reach, height: pose.height + 2 * reach };
}

/** How many device pixels wide a stroke is drawn where `ctx` paints: a width in world units times the device pixels
 *  per world unit, and a `{ px }` width resolved to world units at the view's scale first. */
function strokeDevicePx(stroke: Stroke, ctx: NodePaintCtx | undefined): number {
  const width = stroke.width ?? 1;
  const world = typeof width === 'number' ? width : width.px / (ctx?.scale ?? 1);
  return world * (ctx?.pixelScale ?? 1);
}

/** Whether a stroke puts anything down: a paint that shows, at a width above zero. */
function drawsStroke({ paint, width = 1 }: Stroke): boolean {
  return paintShows(paint) && (typeof width === 'number' ? width : width.px) > 0;
}

/** A box's outline: the rounded rect it is painted as and picked by, so a press in a corner's empty curve misses. */
export const boxOutline = ({ x, y, width, height }: RectPose) => roundRectPath(x, y, width, height, CORNER);

// --8<-- [start:bounds]
/** Every pixel a box's drawing can put down: the pose box and the stroke's reach past it. A canvas that culls skips the
 *  box when this misses the view, and the visibility index files the box by it. */
const boxBounds: NonNullable<NodeShapeEntry<StoatData, RectPose>['bounds']> = (node, pose, ctx) => {
  if (node.data?.role !== 'box') return null;
  const reach = strokeReach(node.data.stroke, ctx);
  return Number.isFinite(reach) ? grown(pose, reach) : null;
};
// --8<-- [end:bounds]

/** The painter for Stoat's boxes: a rounded rect in the box's fill and stroke. */
export const BOX_PAINTER: NodeShapeEntry<StoatData, RectPose> = {
  id: 'stoat:box',
  matches: (node) => node.data?.role === 'box',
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
  boundsShrinkWithZoom: true,
  bounds: boxBounds,
  // What a press picks: the same rounded rect `paint` draws.
  silhouette: (_node, pose) => boxOutline(pose),
  // --8<-- [start:ladder]
  // Two ways to draw a box, by its size on screen. Below `FULL_FROM_PX` it is one plain rect, with no corners to round,
  // that looks like its full drawing made cheap. A box with a fill that shows is a rect in that fill, outlined in its
  // stroke only while the outline is at least one device pixel wide, below which an outline cannot be drawn at its own
  // width: a stroke in world units shrinks with the box, so most boxes are one fill here, but a small box with a thick
  // or screen-sized stroke keeps it. One with only an outline that shows is a rect outlined in it, and one with neither
  // draws nothing. The rung is bounded as the full drawing is.
  ladder: {
    rungs: [
      {
        id: 'block',
        fromPx: 0,
        // The rect and, when it is outlined, the stroke's reach: within the box's own bounds, so culling can skip it.
        boundsShrinkWithZoom: true,
        bounds: boxBounds,
        paint(node, pose, ctx) {
          if (node.data?.role !== 'box') return [];
          const { x, y, width, height } = pose;
          const { fill: body, stroke } = node.data;
          const path = { kind: 'rect', x, y, width, height } as const;
          const fill = paintShows(body.paint) ? commandFill(body, pose) : null;
          const outline = drawsStroke(stroke) ? commandStroke(stroke, pose) : null;
          if (fill && outline && strokeDevicePx(stroke, ctx) >= 1) return [{ kind: 'path', path, fill, stroke: outline }];
          if (fill) return [{ kind: 'path', path, fill }];
          return outline ? [{ kind: 'path', path, stroke: outline }] : [];
        },
      },
      { id: 'full', fromPx: FULL_FROM_PX },
    ],
  },
  // --8<-- [end:ladder]
};

/** The height of the row along a lane's top that its title is centered in, in world units. A lane's layout keeps its
 *  boxes below it. */
export const LANE_TITLE_HEIGHT = 20;
/** How far a lane's title sits in from its top-left corner, and the row it is centered in, in world units. */
const TITLE = { inset: 8, height: LANE_TITLE_HEIGHT };
/** The title's typography, in the family Stoat registers, and its paint: a fill, as a node's would be. */
const TITLE_STYLE = { fontFamily: STOAT_FONT, fontSize: 11 };
const TITLE_PAINT = { fill: { paint: { color: '#1f2933' } } };

/** Where a lane's title is set: in from the lane's top-left corner, wrapped to the lane's width less the inset on
 *  each side (none, in a lane narrower than both insets), centered in its row. What paints the title and what bounds it
 *  both read this. */
function titleBox(pose: Bounds) {
  return {
    x: pose.x + TITLE.inset, y: pose.y, width: Math.max(0, pose.width - 2 * TITLE.inset), height: TITLE.height,
    verticalAlign: 'center' as const,
  };
}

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
    const at = titleBox(pose);
    const text = textCommand(at.x, at.y, title, TITLE_STYLE, at.width, at.height, at.verticalAlign, TITLE_PAINT);
    return [body, text];
  },
  // The body and the stroke's reach past it, with the box every line of the title is set in: an unbreakable word runs
  // past the wrap width, and several lines in a narrow lane run above and below the row they are centered in. Where
  // only a layout could say how far the title reaches, the lane is unbounded, which is never culled wrongly. A canvas
  // that culls skips a lane whose bounds miss the view.
  boundsShrinkWithZoom: true,
  bounds(node, pose, ctx) {
    if (node.data?.role !== 'lane') return null;
    const reach = strokeReach(node.data.stroke, ctx);
    if (!Number.isFinite(reach)) return null;
    const at = titleBox(pose);
    const title = textLineBounds({ ...at, text: node.data.title, style: { ...TITLE_STYLE, wrap: true } }, ctx?.scale ?? 1);
    if (title === null) return null;
    const body = grown(pose, reach);
    const x = Math.min(body.x, title.x);
    const y = Math.min(body.y, title.y);
    return {
      x, y,
      width: Math.max(body.x + body.width, title.x + title.width) - x,
      height: Math.max(body.y + body.height, title.y + title.height) - y,
    };
  },
};

/** Stoat's own painters: what its preset installs in a scene's registry while a canvas runs it, and what an export
 *  registers there itself, since one may run with no canvas mounted. */
export const STOAT_PAINTERS = [BOX_PAINTER, LANE_PAINTER];
