import { releaseImageSource } from '../cache/GLImageCache';
import { retireNameOf } from './bitmapNames';
import { DeferredCloses } from './deferredCloses';

/** How many cache entries hold each bitmap: a loader may answer two `src`s with one. */
let owners = new WeakMap<ImageBitmap, number>();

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
  for (const bitmap of afterLoads.take(oldest)) {
    if (owners.has(bitmap)) continue;
    releaseImageSource(bitmap);
    closeWhenUnowned(bitmap);
  }
}

function closeWhenUnowned(bitmap: ImageBitmap): void {
  if (owners.has(bitmap)) return;
  if (holds > 0) {
    afterHolds.add(bitmap);
    return;
  }
  retireNameOf(bitmap);
  bitmap.close();
}

function closeAfterLoads(bitmap: ImageBitmap): void {
  if (pendingLoads.size === 0) closeWhenUnowned(bitmap);
  else afterLoads.add(bitmap, loadsBegun);
}

/** Open {@link holdImageBitmaps} holds, and the bitmaps dropped while one is open. */
let holds = 0;
let afterHolds = new DeferredCloses();

/** A cache entry takes `bitmap`, so a close a hold deferred no longer reaches it. */
export function owned(bitmap: ImageBitmap): void {
  owners.set(bitmap, (owners.get(bitmap) ?? 0) + 1);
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
  closeAfterLoads(bitmap);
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
    for (const bitmap of afterHolds.take()) {
      // Taken back by an entry since it was dropped: no longer this hold's to close.
      if (owners.has(bitmap)) continue;
      // A draw during the hold may have uploaded the bitmap again since it was dropped.
      releaseImageSource(bitmap);
      closeAfterLoads(bitmap);
    }
  };
}

/** @internal test seam. */
export function _resetBitmapHoldsForTests(): void {
  owners = new WeakMap();
  pendingLoads = new Set();
  afterLoads = new DeferredCloses();
  holds = 0;
  afterHolds = new DeferredCloses();
}
