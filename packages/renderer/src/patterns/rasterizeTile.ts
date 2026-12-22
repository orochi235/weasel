import type { TilePatternOptions } from './';

/** The widest tile drawn: the texture side every WebGL2 context supports. A larger size is drawn at this one. */
export const MAX_TILE_SIZE = 2048;

/** Draw one tile, `size` rounded to whole pixels and held to {@link MAX_TILE_SIZE}, and hand back its pixels, or `null` where no
 *  `OffscreenCanvas` 2D context can be had or `size` holds no whole pixel. Nothing is drawn then. */
export function rasterizeTile(opts: TilePatternOptions): ImageBitmap | null {
  const result = tryRasterizeTile(opts);
  return result === 'unavailable' ? null : result;
}

export function tryRasterizeTile(opts: TilePatternOptions): ImageBitmap | null | 'unavailable' {
  if (!Number.isFinite(opts.size)) return null;
  const size = Math.min(Math.round(opts.size), MAX_TILE_SIZE);
  if (!(size >= 1)) return null;
  if (typeof OffscreenCanvas === 'undefined') return null;
  let off: OffscreenCanvas;
  try {
    off = new OffscreenCanvas(size, size);
  } catch {
    return 'unavailable';
  }
  const oc = off.getContext('2d') as OffscreenCanvasRenderingContext2D | null;
  if (!oc) return 'unavailable';
  opts.draw(oc, size);
  return off.transferToImageBitmap();
}
