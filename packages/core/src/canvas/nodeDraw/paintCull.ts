import type { View } from 'core/viewport/view';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { poseFrameOf, type Rect } from '@weasel-js/geom';
import { boundsMissRect } from '@weasel-js/renderer';
import { mat3, viewToMat3 } from '@weasel-js/geom';
import type { NodePaintCtx } from '../shapeTrait/nodeShapeTypes';

/** Where a node's paint can reach, before its pose frame — the scene
 *  slot's `paintBounds`. `null` means unknown, and the node is painted.
 *  `ctx.inherited` is what its `'inherit'` fill and stroke take, as `drawOne` gets it.
 *  `ctx.rung`, when given, is the level-of-detail rung asked about (see `Ladder`): the box must hold what `drawOne`
 *  paints at that rung, which may reach past its full paint. Absent, the full paint. The render index asks it of every
 *  rung a node can show and holds the node by their union.
 *  Bounds that read `view.x` or `view.y` depend on where the view is, so the render index, which is kept across
 *  pans, holds such a node as unbounded and leaves it to the exact cull of each frame. Scale-dependent bounds
 *  also use the exact cull unless the function declares `boundsShrinkWithZoom`. */
export type PaintBoundsFn<TNode, TPose> = ((
  node: TNode, pose: TPose, view: View, ctx?: Pick<NodePaintCtx, 'inherited' | 'shapes' | 'derivedPath' | 'rung'>,
) => Bounds | null) & {
  /** A box returned at one scale encloses the paint at every larger scale on the same view axes. */
  boundsShrinkWithZoom?: boolean;
};

/** How many of the nodes a {@link paintMissesView} was asked about have a pose box wholly in the view. */
export interface CullTally { inside: number }

/**
 * A predicate true for the nodes whose paint cannot reach `rect` (screen
 * pixels) under `view`, by `paintBounds` taken through the pose frame
 * (`poseFrameOf`) `wrapNodeOutput` applies and then the view. A node `paintBounds` cannot
 * bound is never culled, and neither is one whose pose box is in the view, which is not asked for its
 * bounds: `tally`, when given, counts those.
 */
export function paintMissesView<TNode, TPose>(
  paintBounds: PaintBoundsFn<TNode, TPose>,
  view: View,
  rect: Rect,
  tally?: CullTally,
): (node: TNode, pose: TPose, layerView?: View) => boolean {
  // `layerView` is a parallax plane's own view; planes are few, so one slot
  // of memo covers a walk that meets them layer by layer.
  let last = view;
  let toScreen = viewToMat3(view);
  let world = worldBox(view, rect);
  return (node, pose, layerView = view) => {
    if (layerView !== last) { last = layerView; toScreen = viewToMat3(layerView); world = worldBox(layerView, rect); }
    if (poseWithin(node, pose, world)) {
      if (tally) tally.inside++;
      return false;
    }
    const b = paintBounds(node, pose, layerView);
    if (!b) return false;
    const frame = poseFrameOf(pose);
    const m = frame ? mat3.multiply(toScreen, mat3.fromAffine(frame)) : toScreen;
    return boundsMissRect(b, m, rect);
  };
}

interface WorldBox { x0: number; y0: number; x1: number; y1: number }

function worldBox(view: View, rect: Rect): WorldBox {
  const ax = rect.x / view.scale.x + view.x, bx = (rect.x + rect.width) / view.scale.x + view.x;
  const ay = rect.y / view.scale.y + view.y, by = (rect.y + rect.height) / view.scale.y + view.y;
  return { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
}

/** What `poseWithin` reads of a node and of an upright box pose. */
interface Placed { x?: unknown; y?: unknown; width?: unknown; height?: unknown; rotation?: number; transform?: unknown }

/** Whether `node` is drawn at an upright box lying wholly in `w`. A node that derives its path keeps a placeholder for a
 *  pose, and one with no area, or a pose that is no object (`null` is one a scene may use), says nothing of where it
 *  paints. */
function poseWithin(node: unknown, pose: unknown, w: WorldBox): boolean {
  if (typeof pose !== 'object' || pose === null) return false;
  const { x, y, width, height, rotation, transform } = pose as Placed;
  return typeof x === 'number' && typeof y === 'number' && typeof width === 'number' && typeof height === 'number'
    && width > 0 && height > 0 && x >= w.x0 && y >= w.y0 && x + width <= w.x1 && y + height <= w.y1
    && !rotation && transform === undefined && (node as { dependsOn?: unknown }).dependsOn === undefined;
}
