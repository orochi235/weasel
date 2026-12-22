import { maxImageTextureSide } from '../cache/GLImageCache';
import type { ImageRasterSize } from './imageCache';
import { MAX_VECTOR_RASTER_PIXELS } from './imageLoader';

/** A vector source's raster bookkeeping. `scale` is the current raster's size
 *  over the natural one, always a power of two unless a cap cut it short. */
export interface VectorRaster {
  natural: ImageRasterSize;
  rasterize: (size: ImageRasterSize) => Promise<ImageBitmap>;
  scale: number;
  pending?: number;
  /** Settles when the re-raster `pending` names lands or fails. */
  pendingDone?: Promise<unknown>;
  failed: Set<number>;
  /** The scale the last shrink left, until something asks for more. */
  shrunkTo?: number;
  /** The largest scale a shrunk raster was asked to grow back to. One raster
   *  serves every size a source is drawn at, so that request may be a second
   *  consumer the shrink starved; shrinking below it again would loop. */
  floor: number;
  floorAskedAt: number;
  smallerReads: number;
}

export function createVectorRaster(
  bitmap: ImageBitmap, natural: ImageRasterSize | undefined, rasterize: VectorRaster['rasterize'],
): VectorRaster {
  const dimensions = natural ?? { width: bitmap.width, height: bitmap.height };
  return {
    natural: dimensions,
    rasterize,
    scale: Math.min(bitmap.width / dimensions.width, bitmap.height / dimensions.height),
    failed: new Set(),
    floor: 0,
    floorAskedAt: 0,
    smallerReads: 0,
  };
}

/** A raster is only shrunk once it is this many times larger than needed, so
 *  zooming back and forth across a bucket edge does not re-raster each way. */
const SHRINK_SLACK = 4;
const FLOOR_IDLE_PASSES = 8;
const FLOOR_IDLE_READS = 120;

/** The raster scale `drawnAt` calls for: the next power of two at or above the
 *  natural-to-drawn ratio, capped by texture size and the pixel ceiling. */
function rasterScaleFor(natural: ImageRasterSize, drawnAt: ImageRasterSize, side: number): number | undefined {
  const need = Math.max(drawnAt.width / natural.width, drawnAt.height / natural.height);
  if (!(need > 0) || !Number.isFinite(need)) return undefined;
  const cap = Math.min(
    side / natural.width,
    side / natural.height,
    Math.sqrt(MAX_VECTOR_RASTER_PIXELS / (natural.width * natural.height)),
  );
  return Math.min(2 ** Math.ceil(Math.log2(need)), cap);
}

export function rasterTarget(
  raster: VectorRaster, drawnAt: ImageRasterSize, bitmap: ImageBitmap | undefined, budgetPass: number,
): number | undefined {
  const side = maxImageTextureSide();
  const wanted = rasterScaleFor(raster.natural, drawnAt, side);
  if (wanted === undefined) return undefined;

  if (wanted >= raster.floor) {
    raster.floorAskedAt = budgetPass;
    raster.smallerReads = 0;
  } else if (++raster.smallerReads >= FLOOR_IDLE_READS || budgetPass - raster.floorAskedAt >= FLOOR_IDLE_PASSES) {
    raster.floor = 0;
  }

  const grow = wanted > raster.scale;
  if (grow && raster.shrunkTo === raster.scale) raster.floor = Math.max(raster.floor, wanted);
  const exceedsSide = bitmap !== undefined && Math.max(bitmap.width, bitmap.height) > side;
  const target = grow || exceedsSide ? wanted : Math.max(wanted, raster.floor);
  if (!grow && !exceedsSide && target * SHRINK_SLACK > raster.scale) return undefined;
  return raster.failed.has(target) ? undefined : target;
}
