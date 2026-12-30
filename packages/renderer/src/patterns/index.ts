/**
 * Tile-pattern primitive — a small helper for building repeating texture
 * tiles from a draw callback. The result plugs into a `Paint` of
 * `{ kind: 'texture', texture }` (see `@weasel-js/paint`).
 *
 * For ready-to-use named patterns (hatch, crosshatch, dots, chunks),
 * see the `@weasel-js/renderer/patterns-builtin` subpath.
 */

import { registerTexture } from '../textures/registerTexture';
import type { TextureHandle } from '../textures/registerTexture';
import { rasterizeTile } from './rasterizeTile';

/** Options for `createTilePattern`. */
export interface TilePatternOptions {
  /** Edge length (in pixels) of the square offscreen tile, rounded to whole ones and at most 2048. */
  size: number;
  /** Paint one tile at integer-pixel coordinates `(0, 0) .. (size, size)`. The tile is taken as soon as this returns,
   *  so await anything it draws, an image's decode say, before the call: one that returns a promise throws a
   *  `TypeError`. Images from another origin require CORS. */
  draw: (oc: OffscreenCanvasRenderingContext2D, size: number) => void;
}

/**
 * Render a single tile and register it as a GL texture, returning a
 * `TextureHandle` you can wrap in a `Paint` of
 * `{ kind: 'texture', texture }`. Returns `null` when the rounded size is less than one pixel
 * or an `OffscreenCanvas`, its 2D context, or its pixels cannot be had.
 */
export function createTilePattern(opts: TilePatternOptions): TextureHandle | null {
  const bitmap = rasterizeTile(opts);
  return bitmap ? registerTexture(bitmap) : null;
}
