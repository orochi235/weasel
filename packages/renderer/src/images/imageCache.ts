/**
 * The kit's per-`src` image loader + cache. Shape painters are synchronous
 * and decoding an image is async, so `getImageBitmap` is a synchronous read
 * that returns the decoded `ImageBitmap` when ready, and otherwise returns
 * `undefined` and lazily kicks off a de-duped async load. When a load
 * resolves, fails, or is released, every `subscribeImageReady` listener fires.
 *
 * `src` is any browser-loadable image string: a remote URL, a `blob:` URL, or
 * a `data:image/…;base64,…` URI. The decoded bitmap lives only here, keyed by
 * `src` — never in node `data`. The cache owns it, and closes it when it drops
 * it unless a runtime name refers to it, so a bitmap taken from the cache is valid only until the cache drops it.
 */

import { carryLatestDraw, maxImageTextureSide, releaseImageSource } from '../cache/GLImageCache';
import {
  _endBitmapHoldsForTests, _resetBitmapHoldsForTests, beginBitmapLoad, closeDropped, closeUnlessOwned, holdImageBitmaps,
  type BitmapLoad,
} from './bitmapHolds';
import { owned } from './bitmapOwners';
import {
  _resetBitmapNamesForTests, bitmapSrc, isBitmapSrc, mintedHere, namedBitmap, noteReleasedPicture, retireBitmapName,
} from './bitmapNames';
import {
  _resetFailedImagesForTests, addFailure, forgetFailure, noteFailedRead, recordFailureRead, type FailureReads,
} from './failedImages';
import { isVectorImageSrc, loadImageBitmap, type ImageLoader } from './imageLoader';
import { openImage } from './openImage';
import { exceedsVectorTextureSide, forgetMissedScales, landVectorRaster, rasterTarget, vectorRasterSize, type VectorRaster } from './vectorRaster';
import { nextToDrop } from './imageBudget';
import { noteImageRead } from './imageReads';
import { _resetImageReadyForTests, notifyImageReady } from './imageReady';
import { imagePatternTextureId, trackedImagePatterns } from '../patterns/imagePatternId';
import { batchTextureChanges, invalidateTextureConsumers, unregisterTexture } from '../textures/registerTexture';
import type { ImageRasterSize, ImageStatus } from './imageTypes';

export { subscribeImageReady } from './imageReady';
export { bitmapSrc, holdImageBitmaps, isBitmapSrc, isVectorImageSrc };

export type { ImageNodeData, ImageRasterSize, ImageStatus } from './imageTypes';

interface Entry {
  status: ImageStatus;
  bitmap?: ImageBitmap;
  /** The size a raster source's loader said it declares, where that may not be the bitmap's. */
  natural?: ImageRasterSize;
  vector?: VectorRaster;
  /** While `'loading'`: the load. */
  load?: BitmapLoad;
  failureReads?: FailureReads;
  /** The value of `reads` when this entry was last read. */
  readAt: number;
}

let budgetPass = 0;

/** Decoded RGBA the cache holds before it starts dropping images: 256MB. */
const DEFAULT_BUDGET_BYTES = 256 * 1024 * 1024;

const cache = new Map<string, Entry>();
let budgetBytes = DEFAULT_BUDGET_BYTES;
let reads = 0;
/** `reads` as the last {@link enforceBudget} left it. */
let readsAtLastPass = 0;
/** The sources that landed since the {@link enforceBudget} pass running began. */
const landing = new Set<string>();
let dropping = false;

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
  landing.add(landed);
  // Dropping an image tells the texture registry's subscribers, who may land another: the pass running spares it
  // and weighs it, since it looks at the cache afresh for each image it drops.
  if (dropping) return;
  dropping = true;
  try {
    for (;;) {
      const sources = nextToDrop(cache, budgetBytes, landing, readsAtLastPass);
      if (sources === undefined) break;
      // What waited on an abandoned re-raster hears of it from the caller's notify, after this loop.
      forgetImages(sources);
    }
  } finally {
    dropping = false;
    landing.clear();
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

function startLoad(src: string): void {
  // Before the loader is called: one that reads the cache as it starts finds this load to wait for.
  const inFlight = beginBitmapLoad();
  const failureReads = recordFailureRead(++reads);
  const entry: Entry = { status: 'loading', readAt: reads, load: inFlight, failureReads };
  cache.set(src, entry);
  // The entry keeps the loader it started with: a later `setImageLoader` is for sources not loaded yet.
  void openImage(loader, src).then(
    ({ bitmap, natural, vector }) => {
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
        natural,
        vector,
      });
      enforceBudget(src);
      notifyImageReady();
    },
    () => {
      // Cache the error so a broken `src` doesn't reload-storm.
      if (cache.get(src) !== entry) return;
      cache.set(src, { status: 'error', readAt: ++reads });
      forgetImages(addFailure(src, reads, failureReads));
      notifyImageReady();
    },
  ).finally(inFlight.settle);
}

function maybeReraster(src: string, entry: Entry, v: VectorRaster, drawnAt: ImageRasterSize, side: number): void {
  if (v.pending !== undefined) return;
  const target = rasterTarget(v, drawnAt, entry.bitmap, budgetPass, side);
  if (target === undefined) return;

  const inFlight = v.pending = beginBitmapLoad();
  void v.rasterize(vectorRasterSize(v.natural, target)).then(
    (bitmap) => {
      if (cache.get(src) !== entry) {
        closeUnlessOwned(bitmap);
        return;
      }
      v.pending = undefined;
      const old = entry.bitmap;
      if (!landVectorRaster(v, target, bitmap, old)) closeUnlessOwned(bitmap);
      else if (old !== bitmap) {
        owned(bitmap);
        entry.bitmap = bitmap;
        if (old) {
          carryLatestDraw(old, bitmap);
          closeDropped(old);
        }
        enforceBudget(src);
      }
      notifyImageReady();
    },
    () => {
      // The previous raster keeps painting; only this scale is given up on, until a raster lands or `retryImage`.
      if (cache.get(src) !== entry) return;
      v.pending = undefined;
      v.failed.add(target);
      // A reader waiting on a larger raster hears that none is coming.
      notifyImageReady();
    },
  ).finally(inFlight.settle);
}

/** The bitmap a renderer can use, without starting any work. */
function drawableBitmap(entry: Entry | undefined, side?: number): ImageBitmap | undefined {
  const bitmap = entry?.bitmap;
  return entry?.vector && bitmap && exceedsVectorTextureSide(bitmap, side ?? maxImageTextureSide())
    ? undefined : bitmap;
}

/** Synchronous read. Returns the decoded bitmap when ready; otherwise returns
 *  `undefined` and lazily starts a de-duped async load for `src`.
 *
 *  `drawnAt` is the size in device pixels the image is about to cover. A
 *  vector source ({@link isVectorImageSrc}) uses it to re-rasterize in
 *  power-of-two steps — the current raster is returned until its replacement
 *  is ready, provided it fits the active texture limit. Raster sources ignore it.
 *
 *  The bitmap is valid until the cache drops it: when a load lands and it
 *  goes to fit the budget or gives way to a sharper raster, or on
 *  {@link releaseImage}. Read it again each frame rather than keep it; work
 *  holding it across an `await` takes a {@link holdImageBitmaps} hold. */
export function getImageBitmap(src: string, drawnAt?: ImageRasterSize): ImageBitmap | undefined {
  return readImage(src, drawnAt, true);
}

/** Load as needed and read the raw bitmap for a worker, without applying this realm's texture limit. */
export function readImageForTransfer(src: string): ImageBitmap | undefined {
  return readImage(src, undefined, false);
}

function readImage(src: string, drawnAt: ImageRasterSize | undefined, drawable: boolean): ImageBitmap | undefined {
  noteImageRead(src);
  if (mintedHere(src)) return namedBitmap(src);
  const entry = cache.get(src);
  if (!entry) startLoad(src);
  else {
    entry.readAt = ++reads;
    if (entry.status === 'error') noteFailedRead(src, reads);
    else if (entry.failureReads) recordFailureRead(reads, entry.failureReads);
    if (drawable && entry.vector) {
      const side = maxImageTextureSide();
      const size = drawnAt ?? (drawableBitmap(entry, side) ? undefined : entry.vector.natural);
      if (size) maybeReraster(src, entry, entry.vector, size, side);
      return drawableBitmap(cache.get(src), side);
    }
  }
  // Looked up again: a loader may release `src`, or adopt a bitmap for it, before it returns.
  const current = cache.get(src);
  return drawable ? drawableBitmap(current) : current?.bitmap;
}

/**
 * Hold `bitmap` under `src`, a {@link bitmapSrc} name another realm minted — the page that made
 * a bitmap, read from a render worker — as though it had loaded: drawn from the next frame on,
 * dropped to fit the budget like any load, and freed by {@link releaseImage}. The cache owns it
 * from here, so hand over a bitmap nothing else will close. A name another realm minted that
 * the cache does not hold goes to the loader (`setImageLoader`), which can answer the same way.
 * Throws for a name minted here and for any other kind of `src`, whose loading an adopted bitmap would bypass.
 */
export function adoptBitmapSrc(src: string, bitmap: ImageBitmap): void {
  if (!isBitmapSrc(src)) throw new Error(`weasel imageCache: ${src.slice(0, 80)} is not a bitmapSrc name; it loads through the loader`);
  if (mintedHere(src)) throw new Error(`weasel imageCache: ${src} was minted here; there is nothing to adopt`);
  forgetFailure(src);
  const replaced = cache.get(src);
  const old = replaced?.bitmap;
  if (old !== bitmap) owned(bitmap);
  cache.set(src, { status: 'ready', bitmap, readAt: ++reads });
  if (replaced) loadOf(replaced)?.settle();
  if (old && old !== bitmap) {
    carryLatestDraw(old, bitmap);
    closeDropped(old);
  }
  enforceBudget(src);
  notifyImageReady();
}

/** The size `src` declares, once it has decoded: a vector source's raster
 *  changes with the size it is drawn at, and this does not. `undefined` while it loads or after it failed.
 *  @internal */
export function imageNaturalSize(src: string): ImageRasterSize | undefined {
  const entry = cache.get(src);
  const natural = entry?.vector?.natural ?? entry?.natural;
  if (natural) return natural;
  const bitmap = entry?.bitmap ?? namedBitmap(src);
  return bitmap ? { width: bitmap.width, height: bitmap.height } : undefined;
}

/** Copy an exact vector raster for a worker, without changing the page's raster or attempts. */
export async function copyVectorRaster(src: string, size: ImageRasterSize): Promise<ImageBitmap> {
  const entry = cache.get(src);
  const vector = entry?.vector;
  if (!vector) throw new Error(`weasel: no vector raster for ${src}`);
  const held = entry.bitmap;
  if (held?.width === size.width && held.height === size.height) return createImageBitmap(held);
  const load = beginBitmapLoad();
  try {
    const bitmap = await vector.rasterize(size);
    try {
      if (bitmap.width !== size.width || bitmap.height !== size.height) {
        throw new Error(`weasel: could not rasterize ${src} at ${size.width} × ${size.height}`);
      }
      return await createImageBitmap(bitmap);
    } finally {
      closeUnlessOwned(bitmap);
    }
  } finally {
    load.settle();
  }
}

/** A held bitmap for a renderer, without starting a load or recording a read. */
export function heldDrawableBitmapFor(src: string): ImageBitmap | undefined {
  return mintedHere(src) ? namedBitmap(src) : drawableBitmap(cache.get(src));
}

/** {@link heldDrawableBitmapFor} for a picture standing in while another loads: it counts toward what the budget keeps,
 *  since one dropped would not load again.
 *  @internal */
export function standInImageBitmap(src: string): ImageBitmap | undefined {
  const entry = cache.get(src);
  if (entry) entry.readAt = ++reads;
  return mintedHere(src) ? namedBitmap(src) : drawableBitmap(entry);
}

/** Whether a load of `src`, or a re-raster of a vector source at another size, is in flight:
 *  whether {@link subscribeImageReady} will hear of a new bitmap for it. */
export function imagePending(src: string): boolean {
  const entry = cache.get(src);
  return entry !== undefined && loadOf(entry) !== undefined;
}

/** What `entry` has in flight: its load, or a re-raster at another size. Whatever takes an entry out of the cache
 *  settles it, since what it answers will not be installed. */
const loadOf = (entry: Entry): BitmapLoad | undefined => entry.load ?? entry.vector?.pending;

/**
 * Settles once every load in flight now has landed, failed, or been abandoned (its source released
 * or handed a bitmap), a vector source's re-raster included: what a synchronous render issued after
 * it draws in place of a placeholder.
 * Given `srcs`, only those sources' loads are waited for, so a render waits on its own pictures and not on
 * every load on the page; an empty list resolves at once.
 * Resolves with how many loads it waited for; loads started after the call are not among
 * them. Never rejects: a failed load is an `'error'` status, which the image painter draws
 * as such.
 */
export function imageLoadsSettled(srcs?: Iterable<string>): Promise<number> {
  const waits: Promise<void>[] = [];
  const entries = srcs === undefined ? cache.values() : entriesOf(srcs);
  for (const entry of entries) {
    const inFlight = loadOf(entry);
    if (inFlight) waits.push(inFlight.done);
  }
  return Promise.all(waits).then(() => waits.length);
}

function* entriesOf(srcs: Iterable<string>): Iterable<Entry> {
  for (const src of new Set(srcs)) {
    const entry = cache.get(src);
    if (entry !== undefined) yield entry;
  }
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
 * same `src` loads it again. When a source was held, {@link subscribeImageReady} requests a redraw of retained pixels.
 */
export function releaseImage(src: string): void {
  if (forgetImages([src], true)) notifyImageReady();
}

function forgetImages(sources: readonly string[], released = false): boolean {
  const detached: Entry[] = [];
  let changed = false;
  try {
    batchTextureChanges(() => {
      for (const src of sources) changed = detachImage(src, released, detached) || changed;
    });
  } finally {
    for (const entry of detached) {
      loadOf(entry)?.settle();
      if (entry.bitmap) closeDropped(entry.bitmap, released);
    }
  }
  return changed;
}

/** Remove a source and return whether it held an entry or a runtime bitmap. */
function detachImage(src: string, released: boolean, detached: Entry[]): boolean {
  const bitmap = retireBitmapName(src);
  if (bitmap !== undefined) releaseImageSource(bitmap);
  const entry = cache.get(src);
  cache.delete(src);
  if (entry) detached.push(entry);
  if (released && entry) noteReleasedPicture();
  forgetFailure(src);
  const id = imagePatternTextureId(src);
  const tracked = trackedImagePatterns.delete(id);
  if (!unregisterTexture({ id }) && tracked) invalidateTextureConsumers();
  return entry !== undefined || bitmap !== undefined;
}

/** Load a `src` whose last load failed again, or let the next draw of a loaded vector source ask again for the
 *  sizes its re-raster failed at. Does nothing otherwise. Failed sources stay cached until released or evicted. */
export function retryImage(src: string): void {
  if (forgetFailure(src)) startLoad(src);
  else {
    const vector = cache.get(src)?.vector;
    if (!vector || !forgetMissedScales(vector)) return;
  }
  notifyImageReady();
}

/** @internal test seam — override the async loader so unit tests don't need
 *  a real DOM image. Not part of the public barrel. */
export function __setImageLoaderForTests(fn: ImageLoader): void {
  loader = fn;
}

/** @internal test seam — drop every source as {@link releaseImage} does, telling no subscriber, then clear the
 *  subscribers and restore the default loader. Not part of the public barrel. */
export function _resetImageCacheForTests(): void {
  _endBitmapHoldsForTests();
  forgetImages([...cache.keys()]);
  cache.clear();
  _resetFailedImagesForTests();
  _resetBitmapNamesForTests();
  trackedImagePatterns.clear();
  _resetImageReadyForTests();
  loader = loadImageBitmap;
  budgetBytes = DEFAULT_BUDGET_BYTES;
  reads = 0;
  readsAtLastPass = 0;
  budgetPass = 0;
  landing.clear();
  _resetBitmapHoldsForTests();
}
