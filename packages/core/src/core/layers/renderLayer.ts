import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import type { LayerEffects } from './layerGroup';
import type { RedrawSource } from './redrawSource';
import type { Dims, LayerDims } from './dims';
import type { DrawDims, TileOptions } from './tiles';

/**
 * One layer of a canvas: `draw` turns `data` and the view into draw commands;
 * the other fields control caching, visibility, coordinate space and hit-testing.
 *
 * @template TData - The data object passed to each draw call.
 */
export interface RenderLayer<TData> {
  /** Unique identifier used in visibility maps and ordering arrays. When a
   *  cache is in use, an id must identify the same logical layer across
   *  frames — reusing it for a different layer can serve cross-layer commands. */
  id: string;
  /** Human-readable name for UI toggles. */
  label: string;
  /**
   * Emit a DrawCommand tree, in the coordinates `space` names. A world-space
   * layer must NOT apply the view transform itself.
   */
  draw: (data: TData, view: View, dims: DrawDims) => DrawCommand[];
  /**
   * Optional cache key. When present and a `LayerCommandCache` is supplied to
   * `drawLayers`, the layer's previous `DrawCommand[]` is reused as long as
   * every entry is `Object.is`-equal to the previous call's. A layer with no
   * `deps` rebuilds on every frame. Under `tiles` they say when every tile stales; a tiled layer with a `damage`, which
   * reports the rest, is drawn afresh whenever it is drawn live, since its `deps` are not all its drawing reads.
   *
   * **The returned commands must be treated as immutable.** A cached tree is
   * handed to the renderer again on later frames, so mutating a tree you
   * previously returned corrupts the cache silently rather than erroring.
   *
   * **Screen-space layers are not protected against a stale `view`/`dims`
   * the way world-space layers are** (see `space` below) — include them in
   * `deps` if `draw` reads them.
   */
  deps?: (data: TData, view: View, dims: LayerDims) => readonly unknown[];
  /** Whether the layer is shown when no explicit visibility entry exists.
   *  Defaults to `true` when absent. */
  defaultVisible?: boolean;
  /** Live visibility gate for painting and input, including layers marked `alwaysOn`. */
  visible?: () => boolean;
  /** When true, the layer is always drawn regardless of the visibility map. */
  alwaysOn?: boolean;
  /**
   * Coordinate space the layer draws in.
   *
   * - `'world'` (default): the layer's `draw` returns world-space commands;
   *   `drawLayers` wraps them in a `kind: 'group'` with `viewToMat3(view)`
   *   automatically.
   * - `'screen'`: the layer's `draw` returns screen-space (CSS-pixel)
   *   commands; `drawLayers` passes them through unchanged. World-anchored
   *   chrome inside a screen-space layer must call `worldToScreen` or wrap
   *   the relevant subset with `viewToMat3(view)` manually.
   */
  space?: 'world' | 'screen';
  /**
   * Where the layer learns that state `draw` reads, outside the scene and the
   * props, has changed. The canvas painting it subscribes while the layer is
   * mounted and repaints on every notification.
   */
  subscribe?: RedrawSource['subscribe'];
  /**
   * Full-screen passes run over this layer's own pixels before it joins the
   * frame. See `GroupDrawCommand.effects` for what a pass may read, and
   * {@link import('./layerGroup').LayerGroup} to run one chain over several layers at once. A function is read on every
   * frame, outside `deps`, with the view and size the layer draws under. One that throws is
   * reported under the layer's id, and the layer draws without effects.
   */
  effects?: LayerEffects;
  /**
   * Whether the renderer may keep this layer's pixels between frames and
   * composite them as one quad instead of drawing its commands again — see
   * {@link LayerRetainPolicy} for when `drawLayers` does. `false` never
   * retains it, `true` retains it whatever its size; either way only a layer
   * with `deps`, drawn through a cache.
   */
  retain?: boolean;
  /**
   * Keep this world-space layer as a tile pyramid: its pixels baked into tiles at power-of-two
   * scales, so a zoom draws from tiles and bakes only what is missing, under the canvas's frame
   * budget. See {@link TileOptions}. A screen-space layer cannot be tiled, and draws live with a
   * warning. Layers with `effects` or commands that blend against the layer's backdrop draw live. `deps` must not read the view: their moving stales every tile.
   */
  tiles?: TileOptions;
  /** This layer draws layers of its own, some of them tiled: its `draw` is handed `dims.tiles` to draw them
   *  through. Not for one with `deps`, whose kept commands would outlive the tiles they name. */
  tilesWithin?: boolean;
  /**
   * Optional hit-test for **consumer-attached** layers.
   *
   * Layers registered through `CanvasExtensionApi.registerLayer` or carried
   * in a `SurfaceContribution`'s `layers` are hit-tested last-registered-first,
   * then the `layers` map's, topmost painted first, all ahead of the kit's own
   * selection chrome. First non-null result wins; null means "I don't claim
   * this hit, try the next layer."
   *
   * An overlay (`Tool.overlay`, a contribution's `overlay`) is painted but
   * never hit-tested, so defining `hitTest` on one has no effect.
   *
   * Coordinates are world-space.
   */
  hitTest?: (
    worldX: number,
    worldY: number,
    data: TData,
    view: View,
    dims: Dims,
    /** Chrome-caps visibility predicate. When supplied, the layer must
     *  not return a hit from any chrome element whose id reports
     *  `false`. Absent → every element is hittable. */
    isVisible?: (id: string) => boolean,
  ) => import('../../affordances/types').LayerHit | null;
  /**
   * Called on every pointermove when no gesture is currently captured, so a
   * layer can track hover state. Coords are world-space, and the layer does
   * its own throttling.
   */
  onUncapturedMove?: (
    worldX: number,
    worldY: number,
    evt: PointerEvent,
    view: View,
    dims: Dims,
  ) => void;
  /** Called when the cursor leaves the canvas element. */
  onUncapturedLeave?: () => void;
}
