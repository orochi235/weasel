/** What marks a canvas layer tiled, and how a tiled layer learns what an edit changed. */
import { prefersReducedMotion } from '@weasel-js/react';
import type { TileBox } from '@weasel-js/tiles';
import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import type { LayerDims } from './dims';

/** Where a tiled layer's content changed since the host last asked. A canvas reads a feed once a
 *  frame and hands its boxes to every tiled layer given it, so two canvases need a feed each. */
export interface TileDamage {
  /** The boxes changed since the last call, `'all'` when anything may have, or `[]` for nothing. */
  since(): 'all' | readonly TileBox[];
  /** How far, in screen pixels, paint sized on screen reaches past `box`, one `since` answered: a tile is
   *  staled where `box` grown by that many texels at the tile's own level meets it. Absent, it is 0. */
  reachPx?(box: TileBox): number;
}

export const SCENE_TILE_DAMAGE = Symbol('scene tile damage');

/**
 * How a layer is kept as a tile pyramid: its pixels baked into square tiles at power-of-two
 * scales in its own world space, so a zoom draws tiles it holds and bakes only what is missing,
 * under a frame budget, a coarser tile standing in meanwhile. See `docs/concepts.md`, "Tiled layers".
 */
export interface TileOptions {
  [SCENE_TILE_DAMAGE]?: TileDamage;
  /** A tile's side in texels. Default 512. */
  tilePx?: number;
  /** The finest level. Past it the layer draws live, so a deep zoom stays sharp. */
  maxLevel?: number;
  /** The floor, the level pinned so something can always stand in, holds the layer's whole reach in
   *  at most this many tiles a side, at least 2. Default 2. */
  floorTiles?: number;
  /** How long a tile fades in over its stand-in, and the whole view from one level to the next, which starts once the
   *  next level's tiles on screen are in. At 0 nothing fades. Default 160, and 0 under `prefers-reduced-motion`. */
  fadeMs?: number;
  /** The layer's content bounds, `[x0, y0, x1, y1]` in world units, used to pin a floor.
   *  If omitted or null, cached tiles can still stand in where available. */
  bounds?: () => TileBox | null;
  /** Where its content changed. Without one, only the layer's `deps` moving stales its tiles, all of
   *  them, and a layer with neither is taken to be still. Another object here than the last frame's
   *  stales every tile too, as for another scene. Scene layers also track their own damage. */
  damage?: TileDamage;
  /** Where the layer shows, for now, something no bake of it holds, such as a node a gesture would add:
   *  the boxes, in world units, or `'all'`. The layer is drawn live in place of the tiles there, every
   *  frame that answers any. On a scene layer these regions add to the kit's proposal coverage.
   *  `view` and `dims` are the frame's. */
  over?: (view: View, dims: LayerDims) => 'all' | readonly TileBox[];
  /** The view the layer's own plane is seen through when the canvas's is `view`, for a layer that moves
   *  against the camera: its tiles are kept in that plane's world, so a pan slides them. The layer's
   *  `draw`, `bounds`, `damage` and `over` are then in that world, its `draw` told so by `dims.inPlane`.
   *  Null, or a view no transform holds, draws the layer live under `view`, as a layer with no tiles is.
   *  Absent, the layer is in the canvas's world. */
  plane?: (view: View) => View | null;
  /** Whether this frame draws the layer live in place of its tiles, as a layer with no tiles is drawn, for a
   *  frame that needs what only a live draw gives. `data` is what the layer's `draw` is handed. Absent, never.
   *  A canvas's scene layer answers true while a debug sink records each node it paints. */
  live?: (data: unknown) => boolean;
}

/** What a tiled layer draws through: see `TileHost.layerFrame`. */
export interface LayerTiles {
  layerFrame(
    layerId: string, opts: TileOptions, view: View, dims: LayerDims,
    draw: (view: View, dims: LayerDims) => DrawCommand[], deps: readonly unknown[] | undefined, requireCoverage?: boolean,
  ): DrawCommand[];
}

/** What a layer's `draw` is handed beside its view. */
export interface DrawDims extends LayerDims {
  /** The canvas's tiles, for a layer that draws layers of its own (`RenderLayer.tilesWithin`) to hand to
   *  `drawOneLayer`. */
  tiles?: LayerTiles;
}

/** `TileOptions` as a render worker takes them: the fields that are data. The worker's own copy of the scene says
 *  where a layer's content lies and what changed. */
export interface WorkerTileOptions extends Pick<TileOptions, 'tilePx' | 'maxLevel' | 'floorTiles' | 'fadeMs'> {
  bounds?: undefined;
  damage?: undefined;
  over?: undefined;
  plane?: undefined;
  live?: undefined;
}

/** What a canvas's tiled layers share: the frame budget and the GPU bound. */
export interface TileBudgetOptions {
  /** Milliseconds a frame may spend baking, shared by every tiled layer: the first bake of a frame runs
   *  however long it takes. 0 pauses bakes, as `tiles: 0` does. Default 10. */
  ms?: number;
  /** Tiles a frame may bake at most, which caps the GPU work a clock cannot see. 0 pauses bakes: what
   *  is held still draws, and nothing missing is baked. Default 4. */
  tiles?: number;
  /** Bytes the canvas's tiled layers may hold together, each an equal part. Default 256 MiB. The bound is soft: a
   *  layer keeps its floor tiles and those on screen past its part, so a budget too small for them is exceeded
   *  rather than leaving the screen blank. */
  bytes?: number;
}

/** A tile's side in texels, without its gutter, when `TileOptions.tilePx` is unset. */
export const DEFAULT_TILE_PX = 512;
/** `TileOptions.fadeMs` when it is unset. */
export const defaultTileFadeMs = (): number => (prefersReducedMotion() ? 0 : 160);
/** What a canvas's tiled layers share when `TileBudgetOptions` leaves a field unset: 10 ms and 4 tiles a frame, and 256 MiB of tiles. */
export const DEFAULT_TILE_BUDGET = { ms: 10, tiles: 4, bytes: 256 * 1024 * 1024 } as const;
