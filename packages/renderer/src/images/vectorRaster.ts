import { framesBegunSince, markFramesBegun, maxImageTextureSide, type FrameMarks } from '../cache/GLImageCache';
import type { BitmapLoad } from './bitmapHolds';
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
  /** The re-raster in flight. */
  pending?: BitmapLoad;
  /** Scales whose rasterizing failed since a raster last landed. */
  failed: Set<number>;
  /** Actual dimensions and scale for each mismatched or refused answer, for comparison at the current cap. */
  missed: Map<number, ImageRasterSize & { scale: number }>;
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
function scaleCap({ width, height }: ImageRasterSize, side = maxImageTextureSide()): number {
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

/** The scale `bitmap`'s own dimensions come to. */
const fitOf = (natural: ImageRasterSize, bitmap: ImageRasterSize): number =>
  Math.min(bitmap.width / natural.width, bitmap.height / natural.height);

function landedScale(natural: ImageRasterSize, asked: number, bitmap: ImageBitmap): number {
  return sameSize(vectorRasterSize(natural, asked), bitmap) ? asked : fitOf(natural, bitmap);
}

/** Bookkeeping for a source whose first raster is `bitmap`. `declared` is absent where the loader does not say
 *  what size the source declares; the first raster is then its natural size. */
export function createVectorRaster(
  bitmap: ImageBitmap, rasterize: VectorRaster['rasterize'], declared?: { natural: ImageRasterSize; asked: number },
): VectorRaster {
  const natural = declared?.natural ?? { width: bitmap.width, height: bitmap.height };
  return {
    natural,
    rasterize,
    scale: declared ? landedScale(natural, declared.asked, bitmap) : 1,
    failed: new Set(),
    missed: new Map(),
    floor: 0,
    floorAskedAt: { pass: 0, frames: new WeakMap() },
  };
}

/** Whether a raster exceeds the maximum texture side. */
export const exceedsVectorTextureSide = ({ width, height }: ImageRasterSize, side: number): boolean =>
  Math.max(width, height) > side;

/** Whether a raster is past what {@link scaleCap} allows, by its side or by its pixels. */
const exceedsVectorRasterCap = (size: ImageRasterSize, side: number): boolean =>
  exceedsVectorTextureSide(size, side) || size.width * size.height > MAX_VECTOR_RASTER_PIXELS;

/** Whether `answer` serves a picture asked for at `target` better than `held`. One a renderer may be unable to upload
 *  loses to any that fits; then one covering `target` beats one short of it, the smaller of two that cover it wins,
 *  and the larger of two short of it. `held` keeps a tie. */
function servesBetter(natural: ImageRasterSize, target: number, answer: ImageRasterSize, held: ImageRasterSize): boolean {
  const side = maxImageTextureSide();
  const over = exceedsVectorRasterCap(answer, side);
  if (over !== exceedsVectorRasterCap(held, side)) return !over;
  const exactSize = vectorRasterSize(natural, target);
  const covers = (raster: ImageRasterSize) => raster.width >= exactSize.width && raster.height >= exactSize.height;
  const answerCovers = covers(answer);
  const heldCovers = covers(held);
  if (answerCovers !== heldCovers) return answerCovers;
  return answerCovers
    ? answer.width * answer.height < held.width * held.height
    : fitOf(natural, answer) > fitOf(natural, held);
}

/** Record the actual answer and keep it only if it serves the requested size better at the current cap. */
export function landVectorRaster(
  raster: VectorRaster, target: number, bitmap: ImageBitmap, held: ImageBitmap | undefined,
): boolean {
  const { natural, missed } = raster;
  const exact = sameSize(vectorRasterSize(natural, target), bitmap);
  const landed = exact ? target : fitOf(natural, bitmap);
  const better = held === undefined || servesBetter(natural, target, bitmap, held);
  if (!exact || !better) missed.set(target, { width: bitmap.width, height: bitmap.height, scale: landed });
  if (!better) return false;
  // An exact answer proves this size is available, and says nothing about larger requests.
  if (exact) for (const scale of missed.keys()) if (scale <= target) missed.delete(scale);
  raster.failed.clear();
  raster.shrunkTo = target > raster.scale ? undefined : landed;
  raster.scale = landed;
  return true;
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
function rasterScaleFor(natural: ImageRasterSize, drawnAt: ImageRasterSize, cap: number): number | undefined {
  const need = Math.max(drawnAt.width / natural.width, drawnAt.height / natural.height);
  if (!(need > 0) || !Number.isFinite(need)) return undefined;
  return Math.min(2 ** Math.ceil(Math.log2(need)), cap);
}

/** Whether nothing has asked for the floor in a while: counted in frames, which many reads in one frame or
 *  many images landing between two do not advance, or in landings where no renderer is live to begin any. */
function floorIdle(
  { natural, floorAskedAt }: VectorRaster, floor: number, bitmap: ImageBitmap | undefined, budgetPass: number, cap: number,
): boolean {
  // Only a view showing the picture large enough to need the floor holds it. One of no known size, an infinite
  // one, might.
  const frames = framesBegunSince(floorAskedAt.frames, bitmap, (drawn) =>
    drawn.width === Infinity || drawn.height === Infinity || (rasterScaleFor(natural, drawn, cap) ?? 0) >= floor);
  return frames === undefined ? budgetPass - floorAskedAt.pass >= FLOOR_IDLE_PASSES : frames >= FLOOR_IDLE_FRAMES;
}

/** Reconsider a known answer when it would improve the raster under today's cap. */
function missedTarget(
  { natural, missed, failed }: VectorRaster, target: number, held: ImageBitmap | undefined, grow: boolean, cap: number,
): number | undefined {
  const answer = missed.get(target);
  if (answer === undefined) return target;
  if (held && !servesBetter(natural, target, answer, held)) return undefined;
  return grow && answer.scale <= cap && !missed.has(answer.scale) && !failed.has(answer.scale)
    ? answer.scale
    : target;
}

export function rasterTarget(
  raster: VectorRaster, drawnAt: ImageRasterSize, bitmap: ImageBitmap | undefined, budgetPass: number, side: number,
): number | undefined {
  const cap = scaleCap(raster.natural, side);
  const wanted = rasterScaleFor(raster.natural, drawnAt, cap);
  if (wanted === undefined) return undefined;

  const grow = wanted > raster.scale;
  if (grow && raster.shrunkTo === raster.scale) raster.floor = Math.max(raster.floor, wanted);
  // A renderer opened since the floor was set may hold smaller textures, and no view can ask for more than it takes.
  let floor = Math.min(raster.floor, cap);
  if (floor > 0) {
    if (wanted >= floor) {
      raster.floorAskedAt.pass = budgetPass;
      markFramesBegun(raster.floorAskedAt.frames);
    } else if (floorIdle(raster, floor, bitmap, budgetPass, cap)) {
      raster.floor = floor = 0;
    }
  }

  const over = bitmap !== undefined && exceedsVectorRasterCap(bitmap, side);
  const target = grow && !over ? wanted : Math.max(wanted, floor);
  if (!grow && !over && target * SHRINK_SLACK > raster.scale) return undefined;
  const asked = missedTarget(raster, target, bitmap, grow, cap);
  if (asked === undefined || raster.failed.has(asked)) return undefined;
  return bitmap && sameSize(vectorRasterSize(raster.natural, asked), bitmap) ? undefined : asked;
}
