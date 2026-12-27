/**
 * `ImagePatternPaint` → `TextureHandle`. The handle's id is the paint's `src`,
 * so it is minted synchronously before the image has decoded, and a painter
 * memoizing its commands can hold it from the first frame. The texture behind
 * it is whatever `imageCache` holds for that `src`: absent while it loads,
 * which draws nothing, and re-registered whenever the cache lands, swaps, or
 * drops its bitmap, whether or not anything has looked it up since.
 */

import type { ImagePatternPaint } from '@weasel-js/paint';
import { createPart } from '@weasel-js/registry';
import {
  getImageBitmap, heldImageBitmapFor, imageNaturalSize, subscribeImageReady, type ImageRasterSize,
} from '../images/imageCache';
import {
  ownTextureIds, registerTextureAs, textureRegistry, unregisterTexture,
  type TextureEntry, type TextureHandle,
} from '../textures/registerTexture';
import { closed } from '../draw/closedBitmap';
import { mintedHere } from '../images/bitmapNames';
import { IMAGE_PATTERN_ID_PREFIX as ID_PREFIX, imagePatternTextureId, trackedImagePatterns } from './imagePatternId';

/** The texture that draws `paint`'s picture. Never `null`: an image that has
 *  not decoded yet, or failed to, has a handle that draws nothing. */
export function resolveImagePattern(paint: Pick<ImagePatternPaint, 'src'>): TextureHandle {
  return { id: imagePatternTextureId(paint.src) };
}

/** Ends the one subscription held on the image cache. */
let stopListening: (() => void) | undefined;

/** Keep the registry entry for `id` the bitmap and natural size the image cache holds now. The
 *  cache owns that bitmap and closes it when it drops it, so an entry left
 *  pointing at the old one would upload a closed bitmap. */
function sync(id: string): void {
  const src = id.slice(ID_PREFIX.length);
  if (mintedHere(src)) return;
  if (trackedImagePatterns.size === 0) {
    // Whatever replaces the cache's emitter empties the tracked set, so the listener follows it.
    stopListening?.();
    stopListening = subscribeImageReady(onImageReady);
  }
  trackedImagePatterns.add(id);
  place(id, src, getImageBitmap(src));
}

function place(id: string, src: string, bitmap: ImageBitmap | undefined): void {
  // A bitmap made at runtime is held weakly, by its maker; the registry would hold it until released.
  if (mintedHere(src)) return;
  const held = textureRegistry.get(id);
  const size = bitmap && imageNaturalSize(src);
  if (bitmap === held?.source && size?.width === held?.size?.width && size?.height === held?.size?.height) return;
  // An image node drawing the same SVG re-rasterizes it to its own size; the
  // tile a paint with no extent repeats at stays the picture's natural size.
  if (bitmap) registerTextureAs(id, bitmap, size);
  else unregisterTexture({ id });
}

function onImageReady(): void {
  for (const id of trackedImagePatterns) {
    const src = id.slice(ID_PREFIX.length);
    place(id, src, heldImageBitmapFor(src));
  }
}

/** Read the picture at the size one tile is drawn, so the cache keeps a raster sharp enough for the tile though
 *  a smaller image node reads the same picture. */
function drawnAt(id: string, size: ImageRasterSize): void {
  const src = id.slice(ID_PREFIX.length);
  place(id, src, getImageBitmap(src, size));
}

/** One entry per runtime bitmap, so a lookup on every draw makes none. */
const weakEntryOf = createPart((bitmap: ImageBitmap): TextureEntry => ({ source: bitmap, weak: true }));

/** The entry of a `bitmapSrc` name minted here, answered from the bitmap it names now rather than
 *  registered, so the pattern holds the bitmap no longer than an image node drawing it would. */
function entry(id: string): TextureEntry | undefined {
  const src = id.slice(ID_PREFIX.length);
  if (!mintedHere(src)) return undefined;
  const bitmap = getImageBitmap(src);
  if (bitmap === undefined || closed(bitmap)) return undefined;
  return weakEntryOf(bitmap);
}

ownTextureIds(ID_PREFIX, { revive: sync, touched: sync, entry, drawnAt });
