/**
 * The level a pyramid shows under a byte bound: where the screen and the floor alone would break it,
 * a coarser level that puts fewer tiles on screen, each a quarter of the tiles at half the sharpness.
 */
import type { TileScheme, WantedTile } from './scheme';

/** How many coarser levels with as many tiles on screen are passed over looking for one with fewer. */
const SAME_COUNT_LEVELS = 8;
/** The coarsest level tried. */
const COARSEST = -64;

/** What `scheme` wants of `view` at `level`, or null where the scheme has no such level (a `RangeError`). */
export function wantedOrNull<K, V>(scheme: TileScheme<K, V>, view: V, level: number): readonly WantedTile<K>[] | null {
  try {
    return scheme.wanted(view, level);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** The level at or above `level` whose screen and stand-ins, two payloads a tile, fit `maxBytes` beside
 *  `floorCount` floor tiles, at `bytesPerTile` each; and what the view wants there. Without
 *  `bytesPerTile`, `level`. A scheme with `shownCount` lists only the level chosen. */
export function levelUnderBytes<K, V>(
  scheme: TileScheme<K, V>, view: V, level: number, floorCount: number, bytesPerTile: number | undefined, maxBytes: number,
): { level: number; wanted: readonly WantedTile<K>[] } {
  if (bytesPerTile === undefined) return { level, wanted: scheme.wanted(view, level) };
  const listed = new Map<number, readonly WantedTile<K>[]>();
  const count = (z: number): number | null => {
    if (scheme.shownCount) {
      try {
        return scheme.shownCount(view, z);
      } catch (error) {
        if (error instanceof RangeError) return null;
        throw error;
      }
    }
    const ws = z === level ? scheme.wanted(view, z) : wantedOrNull(scheme, view, z);
    if (ws === null) return null;
    listed.set(z, ws);
    return ws.reduce((n, w) => (w.ring ? n : n + 1), 0);
  };
  const fits = (n: number) => (2 * n + floorCount) * bytesPerTile <= maxBytes;
  let z = level;
  let n = count(z) ?? 0;
  search: while (!fits(n)) {
    for (let d = 1; d <= SAME_COUNT_LEVELS && z - d >= COARSEST; d++) {
      const m = count(z - d);
      if (m === null || m === 0 || m > n) break search;
      if (m < n) {
        z -= d;
        n = m;
        continue search;
      }
    }
    break;
  }
  return { level: z, wanted: listed.get(z) ?? scheme.wanted(view, z) };
}
