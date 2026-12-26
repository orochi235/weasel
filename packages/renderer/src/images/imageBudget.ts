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

/**
 * The least recently read source to drop while `entries` hold more than `budget` bytes, or `undefined` once they
 * fit or nothing more may go. `spared` sources stay, as does an image a live renderer drew in its latest frame and
 * one read after `readBefore`.
 */
export function nextToDrop(
  entries: ReadonlyMap<string, Held>, budget: number, spared: ReadonlySet<string>, readBefore: number,
): string | undefined {
  if (bytesHeld(entries.values()) <= budget) return undefined;
  let oldest: string | undefined;
  let oldestRead = Infinity;
  for (const [src, { bitmap, readAt }] of entries) {
    if (!bitmap || readAt > readBefore || readAt >= oldestRead || spared.has(src)) continue;
    if (imageSourceInLatestFrame(bitmap)) continue;
    oldest = src;
    oldestRead = readAt;
  }
  return oldest;
}
