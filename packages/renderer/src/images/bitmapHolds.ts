import { releaseImageSource } from '../cache/GLImageCache';
import { hasBitmapName, retireNameOf } from './bitmapNames';
import { DeferredCloses } from './deferredCloses';
import { notifyImageReady } from './imageReady';

import { _resetBitmapOwnersForTests, disown, hasBitmapOwner, owned } from './bitmapOwners';

/** A load or re-raster in flight, from before its loader is called until it lands, fails, or nothing wants it. */
export interface BitmapLoad {
  /** Resolves when the load is settled. Never rejects. */
  readonly done: Promise<void>;
  /** Idempotent. After it, the load may not install what it answers. */
  settle(): void;
}

/** The loads in flight by the order they began, oldest first. */
let pendingLoads = new Set<number>();
let loadsBegun = 0;
/** Bitmaps dropped while a load that may answer with one of them was in flight, by the newest load begun then. */
let afterLoads = new DeferredCloses();
let explicitlyReleased = new WeakSet<ImageBitmap>();

export function beginBitmapLoad(): BitmapLoad {
  const loads = pendingLoads;
  const begun = ++loadsBegun;
  loads.add(begun);
  let resolve!: () => void;
  const done = new Promise<void>((r) => { resolve = r; });
  return {
    done,
    settle() {
      if (!loads.delete(begun)) return;
      resolve();
      closeAfterSettled();
    },
  };
}

function closeAfterSettled(): void {
  const [oldest] = pendingLoads;
  freeAndClose(afterLoads.take(oldest));
}

/** A draw may have uploaded a bitmap again since it was dropped, so its textures go once more whatever still keeps
 *  it open. One an entry took back is no longer ours to free. */
function freeAndClose(dropped: readonly ImageBitmap[]): void {
  let retired = false;
  for (const bitmap of dropped) {
    if (hasBitmapOwner(bitmap)) {
      explicitlyReleased.delete(bitmap);
      continue;
    }
    releaseImageSource(bitmap);
    retired = closeOnceUnheld(bitmap) || retired;
  }
  if (retired) notifyImageReady();
}

/** Close `bitmap`, unless a hold or a load it was dropped under is to do so when it ends. */
function closeOnceUnheld(bitmap: ImageBitmap): boolean {
  if (holds.size > 0) afterHolds.add(bitmap);
  else if (!afterLoads.has(bitmap)) {
    if (!explicitlyReleased.delete(bitmap) && hasBitmapName(bitmap)) return false;
    const retired = retireNameOf(bitmap);
    bitmap.close();
    return retired;
  }
  return false;
}

/** Open {@link holdImageBitmaps} holds, and the bitmaps dropped while one is open. */
const holds = new Set<object>();
const afterHolds = new DeferredCloses();

/**
 * A cache entry gives `bitmap` up. Once no entry holds it, free its textures
 * and close it: the image cache owns every bitmap it loads or adopts. While a
 * {@link holdImageBitmaps} hold is open the close waits.
 */
export function closeDropped(bitmap: ImageBitmap, released = false): void {
  if (!disown(bitmap)) return;
  if (released) explicitlyReleased.add(bitmap);
  releaseImageSource(bitmap);
  if (pendingLoads.size > 0) afterLoads.add(bitmap, loadsBegun);
  closeOnceUnheld(bitmap);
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
  const hold = {};
  holds.add(hold);
  return () => {
    if (holds.delete(hold)) closeAfterHolds();
  };
}

function closeAfterHolds(): void {
  if (holds.size === 0) freeAndClose(afterHolds.take());
}

/** @internal test seam: end every hold, so what the cache drops from here on closes. */
export function _endBitmapHoldsForTests(): void {
  holds.clear();
  closeAfterHolds();
}

/** @internal test seam, for once every load is settled and every hold ended. */
export function _resetBitmapHoldsForTests(): void {
  _resetBitmapOwnersForTests();
  pendingLoads = new Set();
  afterLoads = new DeferredCloses();
  explicitlyReleased = new WeakSet();
}
