/**
 * Draw commands to pixels through a `RasterSession`: the hook a file writer calls for what its
 * format cannot express, and gets back an image to place instead.
 */
import { mat3, type GlMat3, type Rect } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { RasterImage } from './renderSceneToPixelsTypes';
import type { RasterSession } from './renderSceneToPixels';
import { warmRender } from './renderSceneToPixels';

/** An axis-aligned rectangle in page units. */
export type RasterRect = Rect;

/**
 * Draws `commands`, which are in a page's frame, in order onto a clear raster of `rect` at `scale`
 * pixels per page unit. `view` is the page's view: what a `world`-unit paint in `commands` resolves
 * through.
 */
export type CommandRasterizer = (
  commands: readonly DrawCommand[],
  rect: RasterRect,
  scale: number,
  view: GlMat3 | undefined,
) => Promise<RasterImage>;

/** How a {@link commandRasterizer} draws what it is handed. */
export interface CommandRasterizerOptions {
  /** Screen space → page units: where `screen`-unit paint is measured. Default the page itself. */
  screen?: GlMat3;
  /** Curve tessellation tolerance in raster pixels, as `renderSceneToPixels` takes it. Default 0.25. */
  flattenTolerancePx?: number;
}

/**
 * A {@link CommandRasterizer} drawing through `session`. The renderer reads `world`-unit paint
 * through the view it is drawn with, so that view is the page view followed by the move from page units
 * to raster pixels, whatever the page view does: flip, rotate, or skew. `screen`-unit paint
 * is in page units too unless `options.screen` says otherwise.
 */
export function commandRasterizer(session: RasterSession, options: CommandRasterizerOptions = {}): CommandRasterizer {
  const { screen, flattenTolerancePx } = options;
  return async (commands, rect, scale, view) => {
    await warmRender({ commands });
    const toPixels = mat3.translated(mat3.scaled(mat3.identity(), scale, scale), -rect.x, -rect.y);
    const size = { width: Math.max(1, Math.round(rect.width * scale)), height: Math.max(1, Math.round(rect.height * scale)) };
    return session.renderCommands([{ kind: 'group', transform: toPixels, children: [...commands] }], size, {
      view: view ? mat3.multiply(Float64Array.from(toPixels), view) : toPixels,
      screen: screen ? mat3.multiply(Float64Array.from(toPixels), screen) : toPixels,
      ...(flattenTolerancePx === undefined ? {} : { flattenTolerancePx }),
    });
  };
}
