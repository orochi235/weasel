import type { Bounds } from './fitViewToBounds';
import type { View } from './view';
import { drawnRectOf } from '@weasel-js/routing';
import { pointFromBox } from '@weasel-js/routing/internal';
import { surfaceClientBox } from './surfaceClientBox';
import type { CanvasSize } from './clampView';
import { poseFrameOf, viewWorldToScreen, type Rect } from '@weasel-js/geom';
import { axisAlignedBounds } from 'core/geometry/unionBounds';

/** Options for {@link sceneNodeClientRect}. */
export interface SceneNodeClientRectOptions {
  /** Node (or container) id to locate. */
  id: string;
  /**
   * Resolve an id to its world-space bounds, or null when unknown.
   * Typically a pose resolver (e.g. from `composeSelectionPose`), its rect
   * pose returned as it is: `(id) => resolvePose(id)`. One carrying a
   * `rotation` or `transform` is projected by the AABB of the box it is drawn
   * in. Only a pose that is itself a path needs `boundsOfPath`.
   */
  getWorldBounds: (id: string) => Bounds | null;
  /** Current viewport. */
  view: View;
  /** The canvas element — supplies the client-coordinate origin. */
  canvas: Element;
  /** Logical frame dimensions when CSS gives the canvas a different size. */
  paintedSize?: CanvasSize;
}

/** Client-coordinate rect (viewport space) — the shape `Callout`'s `anchorRect` expects. */
export type NodeClientRect = Rect;

/**
 * Project a scene node's world bounds to client (viewport) coordinates,
 * e.g. to anchor a `Callout` at a canvas-drawn object. Snapshot
 * semantics: the rect is where the node is *now* — it does not track
 * subsequent pan/zoom or scene mutations.
 */
export function sceneNodeClientRect(opts: SceneNodeClientRectOptions): NodeClientRect | null {
  const found = opts.getWorldBounds(opts.id);
  if (found === null) return null;
  const bounds = poseFrameOf(found) ? axisAlignedBounds(found) : found;
  const { x: x0, y: y0 } = viewWorldToScreen(opts.view, bounds);
  const box = surfaceClientBox(opts.canvas, opts.paintedSize);
  const [left, top] = pointFromBox(box, x0, y0);
  box.left = left;
  box.top = top;
  box.width = bounds.width * opts.view.scale.x;
  box.height = bounds.height * opts.view.scale.y;
  const rect = drawnRectOf(box);
  return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
}
