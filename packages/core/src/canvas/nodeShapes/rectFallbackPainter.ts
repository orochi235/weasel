import type { NodeShapeEntry } from 'canvas/shapeTrait/NodeShape';
import type { RectPose } from 'core/scene/types';
import { boxPath, claimsPoseBox } from 'core/scene/derived/builtInOutlines';
import { isPathLike } from 'core/geometry/autoPoseDescriptor';
import { paintShape, SHAPE_PAINTER } from './shapePainter';
import { NO_OVERFLOW } from './poseBox';

const PAINT_SLOT = 'shape:paint:rect-fallback';

// ─── Built-in painters ─────────────────────────────────────────────────
/** Last-resort painter: any rect-posed mark nothing else claimed, drawn as
 *  `kit:shape` draws `shape: 'rect'`, with its `data.fill` and `data.stroke`.
 *  Its whole box stays grabbable, fill or none, and its stroke reaches past it.
 *  The registry keeps it behind every other painter, `'normal'` ones included. */
export const RECT_FALLBACK_PAINTER: NodeShapeEntry<unknown, RectPose> = {
  id: 'kit:rect-fallback',
  matches: claimsPoseBox,
  paint: (node, pose, ctx) => paintShape(node, pose, ctx, PAINT_SLOT,
    isPathLike(node.pose) ? (node.data as { vertexColors?: number[] } | null)?.vertexColors : undefined),
  silhouette: (_node, p) => boxPath(p),
  overflowBounds: NO_OVERFLOW,
  ink: (node, pose, ctx) => {
    const ink = SHAPE_PAINTER.ink!(node, pose, ctx);
    return ink && { ...ink, filled: true, ...(ink.filled ? {} : { hollow: true }) };
  },
  boundsShrinkWithZoom: true,
  bounds: SHAPE_PAINTER.bounds!,
  drawnBounds: SHAPE_PAINTER.drawnBounds!,
};
