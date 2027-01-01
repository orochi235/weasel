import { markerGeneration, markerHeads, paintedMarkerParts } from '@weasel-js/stroke';
import type { Fill, Stroke } from '@weasel-js/paint';
import { resolveFill, resolveStroke, strokeHasInk } from '@weasel-js/paint';
import { commandFill, commandStroke, type DrawCommand } from '@weasel-js/renderer';
import type { Path } from '@weasel-js/geom';
import type { NodeInkCtx } from 'canvas/shapeTrait/NodeShape';
import { nodeMemo } from 'core/scene/nodeState/nodeMemo';
import type { RectPose } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { isRectPose } from 'core/geometry/autoPoseDescriptor';
import { poseBoxBounds } from './poseBox';
import { boxPath } from 'core/scene/derived/builtInOutlines';
import { poseOutlineDrawnBounds } from './strokedBounds';

/**
 * What a group paints of its own: its pose box, filled with `background` and
 * stroked with `border`, under its children. Not `fill` and `stroke`, which on
 * a group are the paint its children's `'inherit'` takes, as an SVG `<g>`'s are.
 */
export interface GroupBoxData {
  background?: Fill | null;
  border?: Stroke | null;
}

const SLOT = 'shape:group-box';

function visibleBorder(stroke: Stroke | null, pose: RectPose): Stroke | null {
  if (stroke === null || strokeHasInk(stroke)) return stroke;
  const width = stroke.width ?? 1;
  const amount = typeof width === 'number' ? width : width.px;
  if (!(amount > 0 && Number.isFinite(amount))) return null;
  if (!stroke.markerStart && !stroke.markerMid && !stroke.markerEnd) return null;
  for (const { entry } of markerHeads(groupBoxPath(pose), stroke, amount, undefined)) {
    const { fill, outline } = paintedMarkerParts(entry, stroke);
    if (fill || outline) return stroke;
  }
  return null;
}

function boxPaintOf(data: unknown, pose: RectPose): { fill: ReturnType<typeof resolveFill>; stroke: Stroke | null } {
  const d = (data ?? {}) as GroupBoxData;
  return { fill: resolveFill(d.background ?? null), stroke: visibleBorder(resolveStroke(d.border ?? null), pose) };
}

/** Whether a group with `data` at `pose` paints a box. */
export function paintsGroupBox(data: unknown, pose: unknown): pose is RectPose {
  if (!isRectPose(pose)) return false;
  const { fill, stroke } = boxPaintOf(data, pose);
  return fill !== null || stroke !== null;
}

/** The outline of a group's box, in the pose's local frame: what it paints along and, with
 *  `clip: 'outline'` and no `data.path`, what it clips its children to. */
export function groupBoxPath(pose: RectPose): Path {
  return boxPath(pose);
}

/** A group's box paint at `pose`, or `[]` when it paints none. */
export function paintGroupBox(node: { data?: unknown }, pose: unknown): DrawCommand[] {
  if (!isRectPose(pose)) return [];
  const box = pose;
  return nodeMemo(node, SLOT, box, (): DrawCommand[] => {
    const paint = boxPaintOf(node.data, box);
    if (!paint.fill && !paint.stroke) return [];
    const fill = paint.fill && commandFill(paint.fill, box);
    const stroke = paint.stroke && commandStroke(paint.stroke, box);
    return [{ kind: 'path', path: groupBoxPath(box), ...(fill ? { fill } : {}), ...(stroke ? { stroke } : {}) }];
  }, markerGeneration());
}

/** The box a group's box paint fits in, for the cull, or `null` when it paints none. */
export function groupBoxBounds(data: unknown, pose: unknown, ctx: NodeInkCtx | undefined): Bounds | null {
  if (!isRectPose(pose)) return null;
  const { fill, stroke } = boxPaintOf(data, pose);
  return fill || stroke ? poseBoxBounds(pose, stroke, ctx) : null;
}

/** The box a group's box paint covers, its border included, or `null` when it paints none. */
export function groupBoxDrawnBounds(node: { data?: unknown }, pose: unknown, ctx: NodeInkCtx | undefined): Bounds | null {
  if (!isRectPose(pose)) return null;
  const { fill, stroke } = boxPaintOf(node.data, pose);
  return fill || stroke ? poseOutlineDrawnBounds(node, pose, stroke, ctx, 'rect', groupBoxPath) : null;
}
