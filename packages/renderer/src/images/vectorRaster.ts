import { framesBegunSince, markFramesBegun, maxImageTextureSide, type FrameMarks } from '../cache/GLImageCache';
import type { ImageRasterSize } from './imageCache';

/** One vector raster may hold at most 64MB of RGBA. */
export const MAX_VECTOR_RASTER_PIXELS = 4096 * 4096;

/** A vector source's raster bookkeeping. `scale` is the current raster's size
 *  over the natural one: the power of two or the cap it was asked at, or what
 *  its own dimensions come to where the rasterizer answered another size. */
export interface VectorRaster {
  natural: ImageRasterSize;
  rasterize: (size: ImageRasterSize) => Promise<ImageBitmap>;
  scale: number;
  pending?: number;
  /** Settles when the re-raster `pending` names lands or fails. */
  pendingDone?: Promise<unknown>;
  /** Scales whose rasterizing failed since a raster last landed. */
  failed: Set<number>;
  /** Scales answered at another size since a raster last landed as asked. */
  missed: Set<number>;
  /** The scale the last shrink left, until something asks for more. */
  shrunkTo?: number;
  /** The largest scale a shrunk raster was asked to grow back to. One raster
   *  serves every size a source is drawn at, so that request may be a second
   *  consumer the shrink starved; shrinking below it again would loop. */
  floor: number;
  /** When something last asked for at least `floor`. */
  floorAskedAt: { pass: number; frames: FrameMarks };
}

/** The largest scale `natural` may be rasterized at: the texture side and {@link MAX_VECTOR_RASTER_PIXELS}. */
function scaleCap({ width, height }: ImageRasterSize): number {
  const side = maxImageTextureSide();
  return Math.min(side / width, side / height, Math.sqrt(MAX_VECTOR_RASTER_PIXELS / (width * height)));
}

/** The scale of a vector's first raster: its declared size, or the cap where that is smaller. */
export function firstVectorScale(natural: ImageRasterSize): number {
  return Math.min(1, scaleCap(natural));
}

/** The whole pixels `natural` covers at `scale`: rounded down, so a capped scale stays within its cap. */
export function vectorRasterSize(natural: ImageRasterSize, scale: number): ImageRasterSize {
  // A cap divided by a side and multiplied back can land a hair under the whole number it came from.
  const pixels = (length: number): number => Math.max(1, Math.floor(length * scale * (1 + 1e-12)));
  return { width: pixels(natural.width), height: pixels(natural.height) };
}

const sameSize = (a: ImageRasterSize, b: ImageRasterSize): boolean => a.width === b.width && a.height === b.height;

function landedScale(natural: ImageRasterSize, asked: number, bitmap: ImageBitmap): number {
  if (sameSize(vectorRasterSize(natural, asked), bitmap)) return asked;
  return Math.min(bitmap.width / natural.width, bitmap.height / natural.height);
}

/** Bookkeeping for a source whose first raster is `bitmap`. `natural` and the scale `asked` are absent where the
 *  loader does not say what size the source declares; the first raster is then its natural size. */
export function createVectorRaster(
  bitmap: ImageBitmap, rasterize: VectorRaster['rasterize'], declared?: { natural: ImageRasterSize; asked: number },
): VectorRaster {
  const natural = declared?.natural ?? { width: bitmap.width, height: bitmap.height };
  return {
    natural,
    rasterize,
    scale: declared ? landedScale(natural, declared.asked, bitmap) : 1,
    failed: new Set(),
    missed: new Set(),
    floor: 0,
    floorAskedAt: { pass: 0, frames: new WeakMap() },
  };
}

/** Record that `bitmap` answered the re-raster asked at `target`. */
export function landVectorRaster(raster: VectorRaster, target: number, bitmap: ImageBitmap): void {
  const landed = landedScale(raster.natural, target, bitmap);
  raster.shrunkTo = target > raster.scale ? undefined : landed;
  raster.scale = landed;
  raster.failed.clear();
  // Two sizes that are both answered short would clear each other, and ask again every frame.
  if (landed === target) raster.missed.clear();
  else raster.missed.add(target);
}

/** Let the scales given up on be asked for again. Returns whether there were any. */
export function forgetMissedScales(raster: VectorRaster): boolean {
  if (raster.failed.size + raster.missed.size === 0) return false;
  raster.failed.clear();
  raster.missed.clear();
  return true;
}

/** A raster is only shrunk once it is this many times larger than needed, so
 *  zooming back and forth across a bucket edge does not re-raster each way. */
const SHRINK_SLACK = 4;
const FLOOR_IDLE_PASSES = 8;
const FLOOR_IDLE_FRAMES = 120;

/** The raster scale `drawnAt` calls for: the next power of two at or above the
 *  natural-to-drawn ratio, capped by texture size and the pixel ceiling. */
function rasterScaleFor(natural: ImageRasterSize, drawnAt: ImageRasterSize): number | undefined {
  const need = Math.max(drawnAt.width / natural.width, drawnAt.height / natural.height);
  if (!(need > 0) || !Number.isFinite(need)) return undefined;
  return Math.min(2 ** Math.ceil(Math.log2(need)), scaleCap(natural));
}

/** Whether nothing has asked for the floor in a while: counted in frames, which many reads in one frame or
 *  many images landing between two do not advance, or in landings where no renderer is live to begin any. */
function floorIdle({ floorAskedAt }: VectorRaster, bitmap: ImageBitmap | undefined, budgetPass: number): boolean {
  const frames = framesBegunSince(floorAskedAt.frames, bitmap);
  return frames === undefined ? budgetPass - floorAskedAt.pass >= FLOOR_IDLE_PASSES : frames >= FLOOR_IDLE_FRAMES;
}

export function rasterTarget(
  raster: VectorRaster, drawnAt: ImageRasterSize, bitmap: ImageBitmap | undefined, budgetPass: number,
): number | undefined {
  const wanted = rasterScaleFor(raster.natural, drawnAt);
  if (wanted === undefined) return undefined;

  const grow = wanted > raster.scale;
  if (grow && raster.shrunkTo === raster.scale) raster.floor = Math.max(raster.floor, wanted);
  if (raster.floor > 0) {
    if (wanted >= raster.floor) {
      raster.floorAskedAt.pass = budgetPass;
      markFramesBegun(raster.floorAskedAt.frames);
    } else if (floorIdle(raster, bitmap, budgetPass)) {
      raster.floor = 0;
    }
  }

  const exceedsSide = bitmap !== undefined && Math.max(bitmap.width, bitmap.height) > maxImageTextureSide();
  const target = grow || exceedsSide ? wanted : Math.max(wanted, raster.floor);
  if (!grow && !exceedsSide && target * SHRINK_SLACK > raster.scale) return undefined;
  if (raster.failed.has(target) || raster.missed.has(target)) return undefined;
  return bitmap && sameSize(vectorRasterSize(raster.natural, target), bitmap) ? undefined : target;
}
