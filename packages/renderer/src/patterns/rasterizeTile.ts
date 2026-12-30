import type { TilePatternOptions } from './';

/** The widest tile drawn: the texture side every WebGL2 context supports. A larger size is drawn at this one. */
export const MAX_TILE_SIZE = 2048;

/** Draw one tile, `size` rounded to whole pixels and held to {@link MAX_TILE_SIZE}, and hand back its pixels, or `null` where no
 *  `OffscreenCanvas` 2D context can be had, `size` holds no whole pixel, or the pixels cannot be exported. */
export function rasterizeTile(opts: TilePatternOptions): ImageBitmap | null {
  const result = tryRasterizeTile(opts, true);
  return result === 'unavailable' ? null : result;
}

/** Throw for a `draw` that answered with a promise, whose later drawing the tile would lack: `void` admits one. */
function refusePromise(drawn: unknown): void {
  if (typeof (drawn as PromiseLike<unknown> | null | undefined)?.then !== 'function') return;
  // Abandoned here, so its own rejection is not reported as well.
  (drawn as PromiseLike<unknown>).then(undefined, () => {});
  throw new TypeError('createTilePattern: `draw` returned a promise, but the tile is taken as soon as it returns. '
    + 'Await what it draws before the call, and draw synchronously.');
}

/** {@link rasterizeTile}, telling a failure that may pass (`'unavailable'`) from one that cannot (`null`). */
export function tryRasterizeTile(
  opts: TilePatternOptions, checkOrigin = false,
): ImageBitmap | null | 'unavailable' {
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
  refusePromise(opts.draw(oc, size));
  try {
    if (checkOrigin) oc.getImageData(0, 0, 1, 1);
    return off.transferToImageBitmap();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'SecurityError') return null;
    return 'unavailable';
  }
}
