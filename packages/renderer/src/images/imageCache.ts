/**
 * The kit's per-`src` image loader + cache. Shape painters are synchronous
 * and decoding an image is async, so `getImageBitmap` is a synchronous read
 * that returns the decoded `ImageBitmap` when ready, and otherwise returns
 * `undefined` and lazily kicks off a de-duped async load. When a load
 * resolves (or errors), every `subscribeImageReady` listener fires.
 *
 * `src` is any browser-loadable image string: a remote URL, a `blob:` URL, or
 * a `data:image/…;base64,…` URI. The decoded bitmap lives only here, keyed by
 * `src` — never in node `data`. The cache owns it, and closes it when it drops
 * it, so a bitmap taken from the cache is valid only until then.
 */

import { createEmitter } from '@weasel-js/registry';
import { imageSourceInLatestFrame, maxImageTextureSide, releaseImageSource } from '../cache/GLImageCache';
import { _resetBitmapHoldsForTests, closeDropped, closeUnlessOwned, holdImageBitmaps, owned } from './bitmapHolds';
import {
  _resetBitmapNamesForTests, bitmapSrc, isBitmapSrc, mintedHere, namedBitmap, retireBitmapName,
} from './bitmapNames';
import { MAX_VECTOR_RASTER_PIXELS, decodeVector, firstVectorRasterSize, isVectorImageSrc, loadImageBitmap, type ImageLoader } from './imageLoader';
import { noteImageRead } from './imageReads';
import { imagePatternTextureId } from '../patterns/imagePatternId';
import { unregisterTexture } from '../textures/registerTexture';
import type { Rect } from '@weasel-js/geom';

export { bitmapSrc, holdImageBitmaps, isBitmapSrc, isVectorImageSrc };

/** Public shape of an image node's `data`. `src` round-trips through
 *  serialization; the decoded bitmap is held in this cache, not on the node. */
export interface ImageNodeData {
  image: {
    src: string;
    /** An already decoded source drawn while the replacement is loading.
     *  A failed replacement shows the error placeholder. The previous
     *  source never starts a load. */
    previous?: string;
    opacity?: number;
    /** The part of the bitmap drawn into the pose rect, as fractions of the
     *  bitmap's width and height from its top-left. Omitted draws the whole
     *  bitmap. Fractions, so the data means the same thing before the bitmap
     *  has decoded and after `src` is swapped for another resolution. */
    source?: Rect;
    /** Mirror the drawn region within the pose rect. The rect does not move. */
    flipX?: boolean;
    flipY?: boolean;
  };
}

/** Where an image is in its load: never requested, in flight, decoded, or
 *  failed. Renderers paint a placeholder for anything but `'ready'`. */
export type ImageStatus = 'idle' | 'loading' | 'ready' | 'error';

/** A size in device pixels. */
export interface ImageRasterSize {
  width: number;
  height: number;
}

/** A vector source's raster bookkeeping. `scale` is the current raster's size
 *  over the natural one, always a power of two unless a cap cut it short. */
interface VectorRaster {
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
}

interface Entry {
  status: ImageStatus;
  bitmap?: ImageBitmap;
  vector?: VectorRaster;
  /** While `'loading'`: settles when the load lands or fails. */
  done?: Promise<unknown>;
  /** The value of `reads` when this entry was last read. */
  readAt: number;
}

/** A raster is only shrunk once it is this many times larger than needed, so
 *  zooming back and forth across a bucket edge does not re-raster each way. */
const SHRINK_SLACK = 4;
const FLOOR_IDLE_PASSES = 8;
let budgetPass = 0;

/** Decoded RGBA the cache holds before it starts dropping images: 256MB. */
const DEFAULT_BUDGET_BYTES = 256 * 1024 * 1024;

const MAX_FAILED_IMAGES = 256;
const failedImages = new Set<string>();
const cache = new Map<string, Entry>();
let budgetBytes = DEFAULT_BUDGET_BYTES;
let reads = 0;
/** `reads` as the last {@link enforceBudget} left it. */
let readsAtLastPass = 0;
let ready = createEmitter();

let loader: ImageLoader = loadImageBitmap;

/** Replace how a `src` becomes a bitmap, for a realm the cache's own loader cannot serve —
 *  a worker has no `<img>` to rasterize an SVG with. `null` puts back {@link loadImageBitmap}.
 *  Images already loaded stay; the next load goes through `fn`. */
export function setImageLoader(fn: ImageLoader | null): void {
  loader = fn ?? loadImageBitmap;
}

/** The loader the cache loads through now: {@link loadImageBitmap} unless {@link setImageLoader}
 *  replaced it. A replacement can keep this one to hand on what it does not serve. */
export function imageLoader(): ImageLoader {
  return loader;
}

/** Load through {@link loader}, a synchronous throw read as a rejection so the entry settles. */
function load(src: string, size?: ImageRasterSize): Promise<ImageBitmap> {
  try {
    return loader(src, size);
  } catch (error) {
    return Promise.reject(error);
  }
}

function notify(): void {
  ready.emit();
}

const bytesOf = (bitmap: ImageBitmap | undefined): number =>
  (bitmap ? bitmap.width * bitmap.height * 4 : 0);

/**
 * Drop least recently read images until the cache fits its budget. Run when a
 * bitmap lands, which is the only time the total grows.
 *
 * Two kinds of image are never dropped, so the budget is a target and a scene
 * showing more than it holds stays over: one a live renderer drew in its
 * latest frame, and one read since the previous pass. Without the first a
 * static canvas would lose what it is showing; without the second a reader
 * that never draws through GL would reload on every pass.
 */
function enforceBudget(landed: string): void {
  const aliases = new Map<ImageBitmap, number>();
  let total = 0;
  for (const { bitmap } of cache.values()) {
    if (!bitmap) continue;
    const count = aliases.get(bitmap) ?? 0;
    if (count === 0) total += bytesOf(bitmap);
    aliases.set(bitmap, count + 1);
  }
  if (total > budgetBytes) {
    const idle = [...cache].filter(([src, entry]) =>
      src !== landed && entry.bitmap !== undefined && entry.readAt <= readsAtLastPass
      && !imageSourceInLatestFrame(entry.bitmap));
    idle.sort((a, b) => a[1].readAt - b[1].readAt);
    for (const [src, entry] of idle) {
      if (total <= budgetBytes) break;
      const { bitmap } = entry;
      if (!bitmap) continue;
      const count = aliases.get(bitmap)! - 1;
      if (count === 0) total -= bytesOf(bitmap);
      aliases.set(bitmap, count);
      releaseImage(src);
    }
  }
  readsAtLastPass = reads;
  budgetPass++;
}

/**
 * Set how many bytes of decoded RGBA the cache may hold, and return the
 * previous value. Default 256MB; `Infinity` never drops anything. Takes
 * effect when the next image lands. A dropped image loads again on its next
 * {@link getImageBitmap}, as one never requested does.
 */
export function setImageCacheBudget(bytes: number): number {
  const previous = budgetBytes;
  budgetBytes = bytes;
  return previous;
}

async function loadInitial(src: string): Promise<{ bitmap: ImageBitmap; vector?: VectorRaster }> {
  if (!isVectorImageSrc(src)) return { bitmap: await load(src) };
  const currentLoader = loader;
  const decoded = currentLoader === loadImageBitmap ? await decodeVector(src) : undefined;
  const natural = decoded?.natural;
  const bitmap = decoded && natural
    ? await decoded.rasterize(firstVectorRasterSize(natural.width, natural.height))
    : await load(src);
  const dimensions = natural ?? { width: bitmap.width, height: bitmap.height };
  return {
    bitmap,
    vector: {
      natural: dimensions,
      rasterize: decoded?.rasterize ?? ((size) => load(src, size)),
      scale: Math.min(bitmap.width / dimensions.width, bitmap.height / dimensions.height),
      failed: new Set(),
      floor: 0,
      floorAskedAt: budgetPass,
    },
  };
}

function startLoad(src: string): void {
  const entry: Entry = { status: 'loading', readAt: ++reads };
  cache.set(src, entry);
  entry.done = loadInitial(src).then(
    ({ bitmap, vector }) => {
      // The entry may have been replaced/cleared mid-flight (reset, etc.);
      // only commit if this src is still the one we started loading.
      if (cache.get(src) !== entry) {
        closeUnlessOwned(bitmap);
        return;
      }
      owned(bitmap);
      cache.set(src, {
        status: 'ready',
        bitmap,
        readAt: entry.readAt,
        vector,
      });
      enforceBudget(src);
      notify();
    },
    () => {
      // Cache the error so a broken `src` doesn't reload-storm.
      if (cache.get(src) !== entry) return;
      cache.set(src, { status: 'error', readAt: entry.readAt });
      failedImages.add(src);
      if (failedImages.size > MAX_FAILED_IMAGES) {
        const oldest = failedImages.values().next().value;
        if (oldest !== undefined) releaseImage(oldest);
      }
      notify();
    },
  );
}

/** The raster scale `drawnAt` calls for: the next power of two at or above the
 *  natural-to-drawn ratio, capped by texture size and the pixel ceiling. */
function rasterScaleFor(natural: ImageRasterSize, drawnAt: ImageRasterSize): number | undefined {
  const need = Math.max(drawnAt.width / natural.width, drawnAt.height / natural.height);
  if (!(need > 0) || !Number.isFinite(need)) return undefined;
  const side = maxImageTextureSide();
  const cap = Math.min(
    side / natural.width,
    side / natural.height,
    Math.sqrt(MAX_VECTOR_RASTER_PIXELS / (natural.width * natural.height)),
  );
  return Math.min(2 ** Math.ceil(Math.log2(need)), cap);
}

function maybeReraster(src: string, entry: Entry, v: VectorRaster, drawnAt: ImageRasterSize): void {
  if (v.pending !== undefined) return;
  const wanted = rasterScaleFor(v.natural, drawnAt);
  if (wanted === undefined) return;
  const grow = wanted > v.scale;
  if (budgetPass - v.floorAskedAt >= FLOOR_IDLE_PASSES) v.floor = 0;
  if (grow && v.shrunkTo === v.scale) v.floor = Math.max(v.floor, wanted);
  if (wanted >= v.floor) v.floorAskedAt = budgetPass;
  const side = maxImageTextureSide();
  const bitmap = entry.bitmap;
  const exceedsSide = bitmap !== undefined && Math.max(bitmap.width, bitmap.height) > side;
  const target = grow || exceedsSide ? wanted : Math.max(wanted, v.floor);
  if (!grow && !exceedsSide && target * SHRINK_SLACK > v.scale) return;
  if (v.failed.has(target)) return;

  v.pending = target;
  const size = {
    width: Math.max(1, Math.round(v.natural.width * target)),
    height: Math.max(1, Math.round(v.natural.height * target)),
  };
  v.pendingDone = v.rasterize(size).then(
    (bitmap) => {
      if (cache.get(src) !== entry) {
        closeUnlessOwned(bitmap);
        return;
      }
      v.pending = undefined;
      const old = entry.bitmap;
      if (old !== bitmap) owned(bitmap);
      entry.bitmap = bitmap;
      v.shrunkTo = grow ? undefined : target;
      v.scale = target;
      if (old && old !== bitmap) closeDropped(old);
      enforceBudget(src);
      notify();
    },
    () => {
      // The previous raster keeps painting; only this scale is given up on.
      if (cache.get(src) !== entry) return;
      v.pending = undefined;
      v.failed.add(target);
      // A reader waiting on a larger raster hears that none is coming.
      notify();
    },
  );
}

/** Synchronous read. Returns the decoded bitmap when ready; otherwise returns
 *  `undefined` and lazily starts a de-duped async load for `src`.
 *
 *  `drawnAt` is the size in device pixels the image is about to cover. A
 *  vector source ({@link isVectorImageSrc}) uses it to re-rasterize in
 *  power-of-two steps — the current raster is returned until the sharper one
 *  is ready. Raster sources ignore it.
 *
 *  The bitmap is valid until the cache drops it: when a load lands and it
 *  goes to fit the budget or gives way to a sharper raster, or on
 *  {@link releaseImage}. Read it again each frame rather than keep it; work
 *  holding it across an `await` takes a {@link holdImageBitmaps} hold. */
export function getImageBitmap(src: string, drawnAt?: ImageRasterSize): ImageBitmap | undefined {
  noteImageRead(src);
  if (mintedHere(src)) return namedBitmap(src);
  const entry = cache.get(src);
  if (!entry) {
    startLoad(src);
    return undefined;
  }
  entry.readAt = ++reads;
  if (entry.status === 'error') {
    failedImages.delete(src);
    failedImages.add(src);
  }
  if (drawnAt && entry.vector) maybeReraster(src, entry, entry.vector, drawnAt);
  return entry.bitmap;
}

/**
 * Hold `bitmap` under `src`, a {@link bitmapSrc} name another realm minted — the page that made
 * a bitmap, read from a render worker — as though it had loaded: drawn from the next frame on,
 * dropped to fit the budget like any load, and freed by {@link releaseImage}. The cache owns it
 * from here, so hand over a bitmap nothing else will close. A name another realm minted that
 * the cache does not hold goes to the loader (`setImageLoader`), which can answer the same way.
 */
export function adoptBitmapSrc(src: string, bitmap: ImageBitmap): void {
  if (mintedHere(src)) throw new Error(`weasel imageCache: ${src} was minted here; there is nothing to adopt`);
  failedImages.delete(src);
  const old = cache.get(src)?.bitmap;
  if (old !== bitmap) owned(bitmap);
  cache.set(src, { status: 'ready', bitmap, readAt: ++reads });
  if (old && old !== bitmap) closeDropped(old);
  enforceBudget(src);
  notify();
}

/** The size `src` decoded at before any re-rasterizing, once it has: a
 *  vector source's raster changes with the size it is drawn at, and this
 *  does not. `undefined` while it loads or after it failed.
 *  @internal */
export function imageNaturalSize(src: string): ImageRasterSize | undefined {
  const entry = cache.get(src);
  if (entry?.vector) return entry.vector.natural;
  const bitmap = entry?.bitmap ?? namedBitmap(src);
  return bitmap ? { width: bitmap.width, height: bitmap.height } : undefined;
}

/** The bitmap held for `src` now, read without starting a load or counting as a read toward what the budget
 *  drops last.
 *  @internal */
export function heldImageBitmapFor(src: string): ImageBitmap | undefined {
  return mintedHere(src) ? namedBitmap(src) : cache.get(src)?.bitmap;
}

/** Whether a load of `src`, or a re-raster of a vector source at another size, is in flight:
 *  whether {@link subscribeImageReady} will hear of a new bitmap for it. */
export function imagePending(src: string): boolean {
  const entry = cache.get(src);
  return entry?.status === 'loading' || entry?.vector?.pending !== undefined;
}

/**
 * Settles once every load in flight now has landed or failed, a vector source's re-raster
 * included: what a synchronous render issued after it draws in place of a placeholder.
 * Resolves with how many loads it waited for; loads started after the call are not among
 * them. Never rejects: a failed load is an `'error'` status, which the image painter draws
 * as such.
 */
export function imageLoadsSettled(): Promise<number> {
  const waits: Promise<unknown>[] = [];
  for (const entry of cache.values()) {
    if (entry.status === 'loading' && entry.done) waits.push(entry.done);
    if (entry.vector?.pending !== undefined && entry.vector.pendingDone) waits.push(entry.vector.pendingDone);
  }
  return Promise.all(waits).then(() => waits.length);
}

/** Current load status for `src` (`'idle'` if never requested). */
export function imageStatus(src: string): ImageStatus {
  if (mintedHere(src)) return namedBitmap(src) === undefined ? 'idle' : 'ready';
  return cache.get(src)?.status ?? 'idle';
}

/**
 * Forget `src`: close its decoded bitmap, drop its decoded SVG and the textures
 * every live renderer holds for it, an image pattern's included, and abandon a
 * load in flight. The cache is keyed by `src` across every scene on the page,
 * so it cannot know when the last use is gone; whoever does know calls this. A later {@link getImageBitmap} for the
 * same `src` loads it again.
 */
export function releaseImage(src: string): void {
  const bitmap = retireBitmapName(src);
  if (bitmap !== undefined) releaseImageSource(bitmap);
  const entry = cache.get(src);
  cache.delete(src);
  failedImages.delete(src);
  // An image pattern's registry entry would otherwise keep the closed bitmap, and each renderer its texture.
  unregisterTexture({ id: imagePatternTextureId(src) });
  if (entry?.bitmap) closeDropped(entry.bitmap);
}

/** Load a `src` whose last load failed again. Does nothing for a `src` in any
 *  other state. Failed sources stay cached until released or evicted. */
export function retryImage(src: string): void {
  if (!failedImages.delete(src)) return;
  startLoad(src);
  notify();
}

/** Subscribe to load-resolution events (fires after any `src` resolves or
 *  errors). Returns an unsubscribe. */
export function subscribeImageReady(cb: () => void): () => void {
  return ready.subscribe(cb);
}

/** @internal test seam — override the async loader so unit tests don't need
 *  a real DOM image. Not part of the public barrel. */
export function __setImageLoaderForTests(fn: ImageLoader): void {
  loader = fn;
}

/** @internal test seam — clear cache + subscribers and restore the default
 *  loader. Not part of the public barrel. */
export function _resetImageCacheForTests(): void {
  cache.clear();
  failedImages.clear();
  _resetBitmapNamesForTests();
  ready = createEmitter();
  loader = loadImageBitmap;
  budgetBytes = DEFAULT_BUDGET_BYTES;
  reads = 0;
  readsAtLastPass = 0;
  budgetPass = 0;
  _resetBitmapHoldsForTests();
}
