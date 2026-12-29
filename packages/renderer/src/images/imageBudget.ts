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
