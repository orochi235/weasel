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

/** `commands` moved by `(dx, dy)`. A custom shader's `bounds` are in screen space, which no group's transform moves. */
function moved(commands: readonly DrawCommand[], dx: number, dy: number): DrawCommand[] {
  if (dx === 0 && dy === 0) return [...commands];
  const shifted = (cmds: readonly DrawCommand[]): DrawCommand[] => cmds.map((c) => {
    if (c.kind === 'shader') return { ...c, bounds: { ...c.bounds, x: c.bounds.x + dx, y: c.bounds.y + dy } };
    if (c.kind !== 'group') return c;
    const children = shifted(c.children);
    return children.every((child, i) => child === c.children[i]) ? c : { ...c, children };
  });
  return [{ kind: 'group', transform: mat3.translated(mat3.identity(), dx, dy), children: shifted(commands) }];
}

/**
 * A {@link CommandRasterizer} drawing through `session`. The renderer reads `world`-unit paint
 * through the view it is drawn with, so that view is the page view followed by the move of `rect`'s
 * corner to the raster's, whatever the page view does: flip, rotate, or skew. `screen`-unit paint
 * is in page units too unless `options.screen` says otherwise.
 */
export function commandRasterizer(session: RasterSession, options: CommandRasterizerOptions = {}): CommandRasterizer {
  const { screen, flattenTolerancePx } = options;
  return async (commands, rect, scale, view) => {
    await warmRender({ commands });
    const toRect = mat3.translated(mat3.identity(), -rect.x, -rect.y);
    const size = { width: Math.max(1, Math.round(rect.width * scale)), height: Math.max(1, Math.round(rect.height * scale)) };
    return session.renderCommands(moved(commands, -rect.x, -rect.y), size, {
      view: view ? mat3.multiply(Float64Array.from(toRect), view) : toRect,
      screen: screen ? mat3.multiply(Float64Array.from(toRect), screen) : toRect,
      window: { x: 0, y: 0, dims: { width: rect.width, height: rect.height, dpr: scale } },
      ...(flattenTolerancePx === undefined ? {} : { flattenTolerancePx }),
    });
  };
}
