import type { Path } from '@weasel-js/geom';
import type { Stroke, Fill, Inherit } from '@weasel-js/paint';
import type { NodeShapeEntry } from 'canvas/shapeTrait/NodeShape';
import { nodeMemo } from 'core/scene/nodeState/nodeMemo';
import type { RectPose } from 'core/scene/types';
import { claimsShape, pathForShape, SHAPE_KINDS } from 'core/scene/derived/builtInOutlines';
import { inkReach, inkStroke, pathCommand, withAnimatedTrim, withAnimatedVertexColors } from './nodePaint';
import { resolveFill, resolveStroke } from '@weasel-js/paint';
import { NO_OVERFLOW, poseBoxBounds } from './poseBox';
import { poseOutlineDrawnBounds } from './strokedBounds';

type ShapeData = {
  shape: string;
  fill?: Fill | Inherit | null;
  stroke?: Stroke | Inherit | null;
  sides?: number;
  points?: number;
};

const PAINT_SLOT = 'shape:paint:shape';

// ─── Built-in painters ─────────────────────────────────────────────────
/** Built-in shape dispatcher — matches when `data.shape` names a kit-known
 *  shape kind. Computes both paint and silhouette from the pose so consumer
 *  scenes can declare clipping/rendering directly in JSON without
 *  registering a custom painter. */
export const SHAPE_PAINTER: NodeShapeEntry<unknown, RectPose> = {
  id: 'kit:shape',
  matches: claimsShape,
  paint: (node, pose, ctx) => paintShape(node, pose, ctx, PAINT_SLOT),
  overflowBounds: NO_OVERFLOW,
  silhouette: (node, pose) => {
    const d = node.data as { shape: string; sides?: number; points?: number };
    return pathForShape(d, pose);
  },
  ink: (node, _pose, ctx) => {
    const d = (node.data ?? {}) as ShapeData;
    const stroke = resolveStroke(d.stroke, ctx?.inherited?.stroke);
    return {
      filled: resolveFill(d.fill, ctx?.inherited?.fill) !== null,
      ...inkReach(stroke, ctx?.scale),
      ...inkStroke(stroke),
    };
  },
  // Every shape kind is inscribed in the pose box.
  boundsShrinkWithZoom: true,
  bounds: (node, pose, ctx) =>
    poseBoxBounds(pose, resolveStroke(((node.data ?? {}) as ShapeData).stroke, ctx?.inherited?.stroke), ctx),
  drawnBounds: (node, pose, ctx) => {
    const d = (node.data ?? {}) as ShapeData;
    const stroke = resolveStroke(d.stroke, ctx?.inherited?.stroke);
    const outline = d.shape === 'polygon' || d.shape === 'star' ? 'sharp' : d.shape === 'ellipse' ? 'ellipse' : 'rect';
    return poseOutlineDrawnBounds(node, pose, stroke, ctx, outline, (at) => pathForShape(d, at));
  },
};

export function paintShape(
  node: Parameters<NodeShapeEntry<unknown, RectPose>['paint']>[0],
  pose: RectPose,
  ctx: Parameters<NodeShapeEntry<unknown, RectPose>['paint']>[2],
  slot: string,
  vertexColors?: number[],
): ReturnType<NodeShapeEntry<unknown, RectPose>['paint']> {
  return withAnimatedTrim(withAnimatedVertexColors(nodeMemo(node, slot, pose, () => {
    const d = (node.data ?? {}) as ShapeData;
    const path = pathForShape(d, pose);
    const fill = resolveFill(d.fill, ctx?.inherited?.fill);
    const stroke = resolveStroke(d.stroke, ctx?.inherited?.stroke);
    return [pathCommand(path, fill, stroke, vertexColors, pose)];
  }, ctx?.inherited), ctx), ctx);
}

export { SHAPE_KINDS, pathForShape };

/** The outline the built-in shape painter draws for `data` at `pose`, or `null` when `data.shape` names no kind it
 *  draws. */
export function shapePathOf(data: unknown, pose: RectPose): Path | null {
  const d = data as { shape?: unknown; sides?: number; points?: number } | null;
  return typeof d?.shape === 'string' && SHAPE_KINDS.has(d.shape) ? pathForShape(d as { shape: string }, pose) : null;
}
