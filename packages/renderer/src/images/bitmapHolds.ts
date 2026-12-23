import { releaseImageSource } from '../cache/GLImageCache';

/** How many cache entries hold each bitmap: a loader may answer two `src`s with one. */
let owners = new WeakMap<ImageBitmap, number>();

let pendingLoads = new Set<Set<() => void>>();
let pendingCloses = new WeakMap<ImageBitmap, object>();

export function beginBitmapLoad(): () => void {
  const loads = pendingLoads;
  const onSettled = new Set<() => void>();
  loads.add(onSettled);
  return () => {
    loads.delete(onSettled);
    for (const callback of onSettled) callback();
    onSettled.clear();
  };
}

function closeWhenUnowned(bitmap: ImageBitmap): void {
  if (owners.has(bitmap)) return;
  if (holds > 0) closeAfterHolds(bitmap);
  else bitmap.close();
}

function closeAfterLoads(bitmap: ImageBitmap): void {
  pendingCloses.delete(bitmap);
  if (pendingLoads.size === 0) {
    closeWhenUnowned(bitmap);
    return;
  }
  const ref = new WeakRef(bitmap);
  const ticket = {};
  pendingCloses.set(bitmap, ticket);
  let remaining = pendingLoads.size;
  const settled = () => {
    if (--remaining > 0) return;
    const source = ref.deref();
    if (source === undefined || pendingCloses.get(source) !== ticket) return;
    pendingCloses.delete(source);
    if (owners.has(source)) return;
    releaseImageSource(source);
    closeWhenUnowned(source);
  };
  for (const load of pendingLoads) load.add(settled);
}

/** Open {@link holdImageBitmaps} holds, and the bitmaps dropped while one is open: held weakly, so one
 *  no held draw command still references can be collected rather than kept until the hold ends. */
let holds = 0;
let closeLater = new Set<WeakRef<ImageBitmap>>();
let deferred = new WeakSet<ImageBitmap>();
/** `closeLater`'s size at which its collected entries are next swept out. */
let sweepAt = 64;

function closeAfterHolds(bitmap: ImageBitmap): void {
  if (deferred.has(bitmap)) return;
  deferred.add(bitmap);
  closeLater.add(new WeakRef(bitmap));
  if (closeLater.size < sweepAt) return;
  for (const ref of closeLater) if (ref.deref() === undefined) closeLater.delete(ref);
  sweepAt = Math.max(64, closeLater.size * 2);
}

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
    const pending = closeLater;
    closeLater = new Set();
    deferred = new WeakSet();
    sweepAt = 64;
    for (const ref of pending) {
      const bitmap = ref.deref();
      // Taken back by an entry since it was dropped: no longer this hold's to close.
      if (bitmap === undefined || owners.has(bitmap)) continue;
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
  pendingCloses = new WeakMap();
  holds = 0;
  closeLater = new Set();
  deferred = new WeakSet();
  sweepAt = 64;
}
