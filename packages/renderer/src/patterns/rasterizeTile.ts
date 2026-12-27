import type { TilePatternOptions } from './';

/** The widest tile drawn: the texture side every WebGL2 context supports. A larger size is drawn at this one. */
export const MAX_TILE_SIZE = 2048;

/** Draw one tile, `size` rounded to whole pixels and held to {@link MAX_TILE_SIZE}, and hand back its pixels, or `null` where no
 *  `OffscreenCanvas` 2D context can be had, `size` holds no whole pixel, or the pixels cannot be exported. */
export function rasterizeTile(opts: TilePatternOptions): ImageBitmap | null {
  const result = tryRasterizeTile(opts);
  return result === 'unavailable' ? null : result;
}

/** {@link rasterizeTile}, telling a failure that may pass (`'unavailable'`) from one that cannot (`null`). */
export function tryRasterizeTile(opts: TilePatternOptions): ImageBitmap | null | 'unavailable' {
  if (!Number.isFinite(opts.size)) return null;
  const size = Math.min(Math.round(opts.size), MAX_TILE_SIZE);
  if (!(size >= 1)) return null;
  if (typeof OffscreenCanvas === 'undefined') return null;
  let off: OffscreenCanvas;
  let oc: OffscreenCanvasRenderingContext2D | null;
  try {
    off = new OffscreenCanvas(size, size);
    oc = off.getContext('2d');
  } catch {
    return 'unavailable';
  }
  if (!oc) return 'unavailable';
  opts.draw(oc, size);
  try {
    return off.transferToImageBitmap();
  } catch {
    return 'unavailable';
  }
}
