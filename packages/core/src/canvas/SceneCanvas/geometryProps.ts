import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { WorldPoint } from '@weasel-js/routing';
import type { PickingView } from 'core/adapters/types';

/** `<SceneCanvas geometry>`: hit-test and bounds overrides. The surface picks,
 *  hovers, clicks, draws chrome and runs actions through them, under its own
 *  select tool or a consumer's `tools`. */
export interface SceneCanvasGeometry {
  /** Hit-test override. Return the topmost id, the full back-to-front hit
   *  stack (`string[]`), or `null` for empty space. The stack form lets a
   *  consumer with domain overlap ordering (e.g. children over their
   *  container) feed the kit's `topmostOf` the true order instead of
   *  pre-collapsing to one id. Matches `Canvas`'s `pickEvery` shape.
   *  `view` is the view the pick is asked for: its `viewId` when it is not the
   *  surface's own, so a 3D host casts the ray from that view's camera, and the
   *  layer gate of whichever view asks, when it hides anything. */
  pickEvery?: (world: WorldPoint, view?: PickingView) => string | string[] | null;
  /** A node's box in its own layer's world, as its pose is stored; a node on a parallax plane is boxed where the
   *  plane draws it, as the default box is. It answers a container and what it holds as one box, so a fit counts that
   *  box whole, what the container's clip cuts away included. */
  boundsOf?: (id: string) => Bounds | null;
  /**
   * What "the pointer is on this node" means for the default body-pick.
   *
   * - `'pose'` — the node's pose rectangle, including the bounds of a path pose, with rotation honored.
   * - `'shape'` (default) — the pose rect as a pre-filter, then the ink the painter
   *   actually lays down: its silhouette filled or not per the painter's `ink`, plus
   *   its outline widened by the stroke half-width and `pickTolerancePx`.
   *
   * - `'pixels'` — what the canvas last painted, read from its id frames
   *   (`CanvasExtensionApi.readIdsSync`): a custom shader, an effect, or a texture's
   *   transparent parts pick as they look, not as their outline. Nodes covered by
   *   others are still found, so an action excluding the ones it drags sees what
   *   is beneath them. Each pick draws the frame again, culled to a few pixels,
   *   once per layer of the stack under the point, and hover picks on every
   *   pointer move. It falls back to `'shape'` before the first paint, on a
   *   canvas painting with WebGPU or none, and for a pick asked for a view other
   *   than the surface's own.
   *
   * Painters with no silhouette keep the pose-rect answer under `'shape'`. Ignored
   * when `pickEvery` is supplied: that override owns the test.
   */
  picking?: 'pose' | 'shape' | 'pixels';
  /**
   * Grab slop around a shape's outline, in **screen** pixels, so the target keeps
   * its apparent size at any zoom. Default the `targets.pickTolerancePx` kit setting, else 4. It widens the outline test under
   * `picking: 'shape'` and grows the pose-rect pre-filter so those outline hits
   * survive it; under `'pixels'` a node painted within this many pixels of the
   * point, along each axis, is hit. Set `0` for exact geometry.
   */
  pickTolerancePx?: number;
  /**
   * Whether a shape's box includes its stroke as drawn — align, joins, and
   * markers counted — or is the pose's geometry alone. Default `true`. The
   * selection outline and handles sit on it, resize keeps the stroke's
   * outer edge under the pointer without scaling the stroke, and rotate,
   * flip, align, and distribute measure it. Stored geometry is unaffected.
   */
  boundsIncludeStroke?: boolean;
}
