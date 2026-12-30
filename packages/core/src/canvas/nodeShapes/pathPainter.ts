import type {
  Path
} from '@weasel-js/geom';
import type { Stroke, Fill, Inherit } from '@weasel-js/paint';
import type { NodeShapeEntry } from 'canvas/NodeShape';
import { nodeMemo } from 'core/scene/nodeMemo';
import type { RectPose } from 'core/scene/types';
import { boundsOfPath, pathInPoseBox } from '@weasel-js/geom';
import { derivedPartsOf } from 'core/scene/derivedParts';
import { DERIVED_PAINTER, derivedDrawnBounds } from './derivedPainter';
import { PAINT_SLOT } from './memo';
import { inkReach, inkStroke, pathCommand, pathPaintOf, withAnimatedTrim, withAnimatedVertexColors } from './nodePaint';
import { resolveStroke } from '@weasel-js/paint';
import { NO_OVERFLOW, poseBoxBounds } from './poseBox';
import { claimsDataPath, dataPathOutline } from 'core/scene/builtInOutlines';
import { strokedPoseBox } from './strokedBounds';

type PathData = { fill?: Fill | Inherit | null; stroke?: Stroke | Inherit | null; vertexColors?: number[] };

// ─── Built-in painters ─────────────────────────────────────────────────
export const PATH_PAINTER: NodeShapeEntry<unknown, RectPose> = {
  id: 'kit:path',
  matches: claimsDataPath,
  // Memoized: a pure function of `(data, pose)`, and `pathInPoseBox`
  // allocates on every call but the identity (`kind: 'rect'`) branch. See
  // PAINT_SLOT.
  paint: (node, pose, ctx) => ctx?.derivedPath != null
    // A pose override's path stands in for `data.path`, already where it is drawn.
    ? DERIVED_PAINTER.paint(node, pose, ctx)
    : withAnimatedTrim(withAnimatedVertexColors(nodeMemo(node, PAINT_SLOT, pose, () => {
    const d = node.data as PathData & { path: Path };
    const { fill, stroke } = pathPaintOf(d, ctx?.inherited);
    // The pose is baked into the path rather than emitted as a transform, so a box-relative
    // gradient is baked onto the same box, or it would refer to a frame that never exists.
    return [pathCommand(pathInPoseBox(d.path, pose), fill, stroke, d.vertexColors, pose)];
  }, ctx?.inherited), ctx), ctx),
  silhouette: (node, pose, ctx) => dataPathOutline(node.data, pose, ctx?.derivedPath),
  overflowBounds: NO_OVERFLOW,
  ink: (node, pose, ctx) => {
    if (ctx?.derivedPath != null) return DERIVED_PAINTER.ink!(node, pose, ctx);
    const { fill, stroke } = pathPaintOf(node.data as PathData, ctx?.inherited);
    return { filled: fill !== null, ...inkReach(stroke ?? null, ctx?.scale), ...inkStroke(stroke ?? null) };
  },
  // `pathInPoseBox` fits the path's own bounds to the pose box; a path in parts strokes each part its own way.
  boundsShrinkWithZoom: true,
  bounds: (node, pose, ctx) => {
    const stroke = resolveStroke((node.data as PathData).stroke, ctx?.inherited?.stroke);
    if (ctx?.derivedPath == null) return poseBoxBounds(pose, stroke, ctx);
    return derivedPartsOf(ctx.derivedPath) === undefined ? poseBoxBounds(boundsOfPath(ctx.derivedPath), stroke, ctx) : null;
  },
  drawnBounds: (node, pose, ctx) => {
    if (ctx?.derivedPath != null) return derivedDrawnBounds(node, ctx);
    const d = node.data as PathData & { path: Path };
    return strokedPoseBox(node, pose, resolveStroke(d.stroke, ctx?.inherited?.stroke), ctx, (at) => pathInPoseBox(d.path, at));
  },
};
