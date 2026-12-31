import type {
  Path
} from '@weasel-js/geom';
import type { Stroke, Fill, Inherit } from '@weasel-js/paint';
import type { NodeShapeEntry } from 'canvas/shapeTrait/NodeShape';
import { nodeMemo } from 'core/scene/nodeState/nodeMemo';
import type { RectPose } from 'core/scene/types';
import { boundsOfPath, pathInPoseBox } from '@weasel-js/geom';
import { derivedPartsOf } from 'core/scene/derived/derivedParts';
import { DERIVED_PAINTER, derivedDrawnBounds } from './derivedPainter';
import { inkReach, inkStroke, pathCommand, pathPaintOf, withAnimatedTrim, withAnimatedVertexColors } from './nodePaint';
import { resolveStroke } from '@weasel-js/paint';
import { poseBoxBounds } from './poseBox';
import { claimsDataPath, dataPathOutline } from 'core/scene/derived/builtInOutlines';
import { positiveBox, unionBounds } from 'core/geometry/unionBounds';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { strokedPoseBox } from './strokedBounds';

type PathData = { fill?: Fill | Inherit | null; stroke?: Stroke | Inherit | null; vertexColors?: number[] };

const PAINT_SLOT = 'shape:paint:path';

interface CornerBox {
  x: number;
  y: number;
  width: number;
  height: number;
  overflow: Bounds | null;
}

function cornerOverflow(node: { data?: unknown }, pose: RectPose): Bounds | null {
  const path = (node.data as { path: Path }).path;
  if (path.kind !== 'polygon' || path.corners === undefined) return null;
  const held = nodeMemo(node, 'shape:path-corner-box', undefined,
    (): CornerBox => ({ x: NaN, y: NaN, width: NaN, height: NaN, overflow: null }));
  const { x, y, width, height } = pose;
  if (held.x !== x || held.y !== y || held.width !== width || held.height !== height) {
    const measured = boundsOfPath(pathInPoseBox(path, pose));
    const box = positiveBox(pose);
    const overflows = measured.x < box.x || measured.y < box.y
      || measured.x + measured.width > box.x + box.width || measured.y + measured.height > box.y + box.height;
    Object.assign(held, { x, y, width, height, overflow: overflows ? unionBounds([box, measured]) : null });
  }
  return held.overflow;
}

// ─── Built-in painters ─────────────────────────────────────────────────
export const PATH_PAINTER: NodeShapeEntry<unknown, RectPose> = {
  id: 'kit:path',
  matches: claimsDataPath,
  // Memoized: a pure function of `(data, pose)`, and `pathInPoseBox`
  // allocates on every call but the identity (`kind: 'rect'`) branch.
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
  overflowBounds: cornerOverflow,
  ink: (node, pose, ctx) => {
    if (ctx?.derivedPath != null) return DERIVED_PAINTER.ink!(node, pose, ctx);
    const { fill, stroke } = pathPaintOf(node.data as PathData, ctx?.inherited);
    return { filled: fill !== null, ...inkReach(stroke ?? null, ctx?.scale), ...inkStroke(stroke ?? null) };
  },
  boundsShrinkWithZoom: true,
  // Corners can extend past the fitted box when the pose stretches the path unevenly.
  bounds: (node, pose, ctx) => {
    const stroke = resolveStroke((node.data as PathData).stroke, ctx?.inherited?.stroke);
    if (ctx?.derivedPath == null) return poseBoxBounds(cornerOverflow(node, pose) ?? pose, stroke, ctx);
    return derivedPartsOf(ctx.derivedPath) === undefined ? poseBoxBounds(boundsOfPath(ctx.derivedPath), stroke, ctx) : null;
  },
  drawnBounds: (node, pose, ctx) => {
    if (ctx?.derivedPath != null) return derivedDrawnBounds(node, ctx);
    const d = node.data as PathData & { path: Path };
    const box = strokedPoseBox(node, pose, resolveStroke(d.stroke, ctx?.inherited?.stroke), ctx, (at) => pathInPoseBox(d.path, at));
    const overflow = cornerOverflow(node, pose);
    return overflow ? unionBounds([box, overflow]) : box;
  },
};
