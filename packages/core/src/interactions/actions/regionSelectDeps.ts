/** What the region selects and point picks ask of the canvas. */
import type { NodeId } from 'core/scene/types';
import type { PickingView } from 'core/adapters/types';
import type { WorldPoint } from '@weasel-js/routing';
import type { Rect } from '@weasel-js/geom';

/**
 * Topmost-node-at-world-point dep, for any action that needs a single-best
 * pick. The dep walks hits front-to-back and returns the first id not in
 * `exclude`. Pass moving-node roots + their descendants when the caller
 * wants to ignore the nodes it's manipulating.
 */
export type NodeAtPointDep = (
  point: WorldPoint,
  exclude?: Iterable<NodeId>,
) => NodeId | null;

/**
 * The color a viewer sees at a screen point — CSS px from the top-left of the
 * element pointer input lands on — as `#rrggbb`, or `null` where nothing is
 * drawn. It may answer later, as a WebGPU readback does. A screen point,
 * not a world one, so a 3D host answers it from its own camera and pixels.
 */
export type ColorAtDep = (point: { x: number; y: number }) => string | null | Promise<string | null>;

/** What an area-selecting action needs: a way to ask what a region covers,
 *  and a way to read and replace the selection. */
export interface AreaSelectDep {
  /** Return ids of the scene nodes `bounds` touches, skipping any on a layer
   *  `view` (the view the gesture ran in) does not paint. How a node's extent
   *  is tested is the implementation's: the canvas's tests its drawn outline. */
  hitTestArea(
    bounds: Rect,
    view?: PickingView,
  ): NodeId[];
  /** The node selecting `id` selects: the outermost group above it that is
   *  not entered, as a click picks. Absent means `id` itself. */
  targetOf?(id: string): string;
  /** Return the current selection id list. */
  getSelection(): readonly NodeId[];
  /** Replace the current selection. */
  setSelection(ids: readonly NodeId[]): void;
}

/**
 * Adapter dep for `lassoSelectAction`: polygon-lasso hit-testing +
 * selection read/write.
 */
export interface LassoSelectDep {
  /**
   * Hit-test against a closed polygon (vertex order CW or CCW; last→first
   * closing edge is implicit). Returns matching node ids.
   * Optional — when absent, `lassoSelectAction` falls back to AABB via
   * `hitTestArea`.
   */
  hitTestLasso?(
    polygon: ReadonlyArray<WorldPoint>,
    mode: 'centers' | 'intersect' | 'enclosed',
    view?: PickingView,
  ): string[];
  /** Return ids of the nodes the given rect touches (fallback). */
  hitTestArea(
    bounds: Rect,
    view?: PickingView,
  ): string[];
  /** The node selecting `id` selects: the outermost group above it that is
   *  not entered, as a click picks. Absent means `id` itself. */
  targetOf?(id: string): string;
  /** Return the current selection id list. */
  getSelection(): readonly string[];
  /** Replace the current selection. */
  setSelection(ids: readonly string[]): void;
}
