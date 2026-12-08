import { releaseImageSource } from '../cache/GLImageCache';

/** How many cache entries hold each bitmap: a loader may answer two `src`s with one. */
let owners = new WeakMap<ImageBitmap, number>();

/** Open {@link holdImageBitmaps} holds, and the bitmaps dropped while one is open. */
let holds = 0;
let closeLater = new Set<ImageBitmap>();

/** A cache entry takes `bitmap`. A close a hold deferred no longer reaches it. */
export function owned(bitmap: ImageBitmap): void {
  owners.set(bitmap, (owners.get(bitmap) ?? 0) + 1);
  closeLater.delete(bitmap);
}

/**
 * A cache entry gives `bitmap` up. Once no entry holds it, free its textures
 * and close it: the image cache owns every bitmap it loads or adopts. While a
 * {@link holdImageBitmaps} hold is open the close waits.
 */
export function closeDropped(bitmap: ImageBitmap): void {
  const left = (owners.get(bitmap) ?? 0) - 1;
  if (left > 0) {
    owners.set(bitmap, left);
    return;
  }
  owners.delete(bitmap);
  releaseImageSource(bitmap);
  if (holds > 0) closeLater.add(bitmap);
  else bitmap.close();
}

/** Close `bitmap`, a load no entry took, unless an entry holds it already. */
export function closeUnlessOwned(bitmap: ImageBitmap): void {
  owned(bitmap);
  closeDropped(bitmap);
}

/**
 * Keep every bitmap the image cache drops open until the returned release is
 * called. A bitmap taken from the cache is valid only until the cache drops
 * it; work that holds draw commands across an `await` — an export — holds
 * this around itself. Dropping still frees the bitmap's textures and its
 * place in the budget at once. Release is idempotent.
 */
export function holdImageBitmaps(): () => void {
  holds++;
  let open = true;
  return () => {
    if (!open) return;
    open = false;
    if (--holds > 0) return;
    const pending = closeLater;
    closeLater = new Set();
    // A draw during the hold may have uploaded the bitmap again since it was dropped.
    for (const bitmap of pending) {
      releaseImageSource(bitmap);
      bitmap.close();
    }
  };
}

/** @internal test seam. */
export function _resetBitmapHoldsForTests(): void {
  owners = new WeakMap();
  holds = 0;
  closeLater = new Set();
}
