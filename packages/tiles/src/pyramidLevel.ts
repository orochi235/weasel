/**
 * The level a pyramid shows under a byte bound: where the screen and the floor alone would break it,
 * a coarser level that puts fewer tiles on screen, each a quarter of the tiles at half the sharpness.
 */
import type { TileScheme, WantedTile } from './scheme';

/** The coarsest level tried: a thin view straddling an edge aligned over many levels keeps its count all
 *  the way down to the level where the edge is no longer aligned, so the search goes this far. */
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

/** How many of `view`'s tiles at `level` are on screen, by the scheme's `shownCount`; null where it has
 *  none, or no such level (a `RangeError`). */
export function shownOrNull<K, V>(scheme: TileScheme<K, V>, view: V, level: number): number | null {
  if (!scheme.shownCount) return null;
  try {
    return scheme.shownCount(view, level);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** From `level`, where `count` answers `n`, the first level at or coarser than it whose count `fits` takes, trying each
 *  in turn down to `COARSEST`; where none does, the one with the fewest, the finest of those on a tie. The search
 *  ends early at a level whose count is null or zero. Counts need not fall as levels coarsen: a fractional ring can
 *  want more tiles at a coarser level than at a finer one. */
export function coarsenUntil(level: number, n: number, count: (z: number) => number | null, fits: (n: number) => boolean): number {
  if (fits(n)) return level;
  let best = level, fewest = n;
  for (let z = level - 1; z >= COARSEST; z--) {
    const m = count(z);
    if (m === null || m === 0) break;
    if (fits(m)) return z;
    if (m < fewest) {
      best = z;
      fewest = m;
    }
  }
  return best;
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
    if (scheme.shownCount) return shownOrNull(scheme, view, z);
    const ws = z === level ? scheme.wanted(view, z) : wantedOrNull(scheme, view, z);
    if (ws === null) return null;
    listed.set(z, ws);
    return ws.reduce((n, w) => (w.ring ? n : n + 1), 0);
  };
  const z = coarsenUntil(level, count(level) ?? 0, count, (n) => (2 * n + floorCount) * bytesPerTile <= maxBytes);
  return { level: z, wanted: listed.get(z) ?? scheme.wanted(view, z) };
}
