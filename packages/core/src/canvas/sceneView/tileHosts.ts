/** The tile host a renderer's tiled layers bake into: one per renderer, since its tiles are that renderer's textures. */
import { bitmapNameGeneration, type WeaselRenderer } from '@weasel-js/renderer';
import { markerGeneration } from '@weasel-js/stroke';
import { createTileHost, type TileHost } from 'core/layers/tileHost';
import type { TileBudgetOptions } from 'core/layers/tiles';
import { lateContentGeneration } from '../frame/lateContent';

const hosts = new WeakMap<WeaselRenderer, TileHost>();

/** The tile host of `renderer`, or undefined while it has never drawn a tiled layer. */
export function tileHostOf(renderer: WeaselRenderer): TileHost | undefined {
  return hosts.get(renderer);
}

const NO_BUDGET: TileBudgetOptions = {};

/** The tile host a frame of `layers` draws through, sharing `budget`: made the first time one of them is tiled or draws one that is, and
 *  kept after, so the frame that stops tiling a layer frees its tiles. */
export function frameTileHost(
  renderer: WeaselRenderer, layers: readonly { tiles?: unknown; tilesWithin?: boolean }[], budget: TileBudgetOptions = NO_BUDGET,
): TileHost | undefined {
  let host = hosts.get(renderer);
  if (host === undefined && layers.some(wantsTiles)) hosts.set(renderer, host = createTileHost(renderer.tiles, budget, undefined, () => lateContentGeneration() + bitmapNameGeneration() + markerGeneration()));
  host?.setBudget(budget);
  return host;
}

function wantsTiles(layer: { tiles?: unknown; tilesWithin?: boolean }): boolean {
  try {
    return layer.tiles !== undefined || layer.tilesWithin === true;
  } catch {
    // The layer walk reports the accessor failure.
    return false;
  }
}
