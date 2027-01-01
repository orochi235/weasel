import { imageSourceInLatestFrame } from '../cache/GLImageCache';

/** What the budget weighs of a cache entry. */
interface Held {
  bitmap?: ImageBitmap;
  readAt: number;
}

/** Bytes of decoded RGBA `entries` hold, a bitmap two of them share counted once. */
function bytesHeld(entries: Iterable<Held>): number {
  const bitmaps = new Set<ImageBitmap>();
  for (const { bitmap } of entries) if (bitmap) bitmaps.add(bitmap);
  let total = 0;
  for (const { width, height } of bitmaps) total += width * height * 4;
  return total;
}

/** Of the sources holding one bitmap: when the last one was read, and whether every one of them may be dropped. */
interface Sharers { srcs: string[]; readAt: number; mayGo: boolean }

/**
 * All sources of the least recently read bitmap to drop while `entries` hold more than `budget` bytes, or `undefined`
 * once they fit or nothing more may go. A bitmap several sources hold goes only when all of them may, since dropping
 * some frees nothing. `spared` sources stay, as does an image a live renderer drew in its latest frame and one read
 * after `readBefore`.
 */
export function nextToDrop(
  entries: ReadonlyMap<string, Held>, budget: number, spared: ReadonlySet<string>, readBefore: number,
): readonly string[] | undefined {
  if (bytesHeld(entries.values()) <= budget) return undefined;
  const byBitmap = new Map<ImageBitmap, Sharers>();
  for (const [src, { bitmap, readAt }] of entries) {
    if (!bitmap) continue;
    const mayGo = readAt <= readBefore && !spared.has(src);
    const held = byBitmap.get(bitmap);
    if (!held) byBitmap.set(bitmap, { srcs: [src], readAt, mayGo });
    else {
      held.mayGo &&= mayGo;
      held.srcs.push(src);
      held.readAt = Math.max(held.readAt, readAt);
    }
  }
  let oldest: Sharers | undefined;
  for (const [bitmap, held] of byBitmap) {
    if (!held.mayGo || held.readAt >= (oldest?.readAt ?? Infinity) || imageSourceInLatestFrame(bitmap)) continue;
    oldest = held;
  }
  return oldest?.srcs;
}

/** Decoded RGBA the cache holds before it starts dropping images: 256MB. */
const DEFAULT_BUDGET_BYTES = 256 * 1024 * 1024;

/** Owns the decoded bitmap budget and the passes used to age reads between evictions. */
export function createImageBudget(
  entries: ReadonlyMap<string, Held>, reads: () => number, forget: (sources: readonly string[]) => void,
) {
  let bytes = DEFAULT_BUDGET_BYTES;
  let readsAtLastPass = 0;
  let pass = 0;
  const landing = new Set<string>();
  let dropping = false;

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
  function enforce(landed: string): void {
    landing.add(landed);
    // Dropping an image tells the texture registry's subscribers, who may land another: the pass running spares it
    // and weighs it, since it looks at the cache afresh for each image it drops.
    if (dropping) return;
    dropping = true;
    try {
      for (;;) {
        const sources = nextToDrop(entries, bytes, landing, readsAtLastPass);
        if (sources === undefined) break;
        // What waited on an abandoned re-raster hears of it from the caller's notify, after this loop.
        forget(sources);
      }
    } finally {
      dropping = false;
      landing.clear();
    }
    readsAtLastPass = reads();
    pass++;
  }

  return {
    enforce,
    get pass() { return pass; },
    set(next: number): number {
      const previous = bytes;
      bytes = next;
      return previous;
    },
    reset(): void {
      bytes = DEFAULT_BUDGET_BYTES;
      readsAtLastPass = 0;
      pass = 0;
      landing.clear();
    },
  };
}
