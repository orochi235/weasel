/**
 * The level a pyramid shows under a byte bound: where the screen and the floor alone would break it,
 * a coarser level that puts fewer tiles on screen, each a quarter of the tiles at half the sharpness.
 */
import type { TileScheme, WantedTile } from './scheme';

/** The coarsest level tried: a thin view straddling an edge aligned over many levels keeps its count all
 *  the way down to the level where the edge is no longer aligned, so the search goes this far. */
export const COARSEST = -64;

/** What `scheme` wants of `view` at `level`, its ring asked for with `ring`, or null where the scheme has no such level
 *  (a `RangeError`). */
export function wantedOrNull<K, V>(scheme: TileScheme<K, V>, view: V, level: number, ring: boolean): readonly WantedTile<K>[] | null {
  try {
    return scheme.wanted(view, level, ring);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** The keys of `wanted`, those on screen apart from the ring, each by `priority`, the lowest first and equal ones as listed. */
export function inBakeOrder<K>(wanted: readonly WantedTile<K>[]): { onScreen: K[]; ring: K[] } {
  const keys = (ring: boolean) => wanted.filter((w) => !!w.ring === ring).sort((a, b) => a.priority - b.priority).map((w) => w.key);
  return { onScreen: keys(false), ring: keys(true) };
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

/** From `level`, where `count` answers `n`, the first level at or coarser than it whose count `fits` takes there, trying each
 *  in turn down to `COARSEST`; where none does, the one with the fewest, the finest of those on a tie. The search
 *  ends early at a level whose count is null or zero. Counts need not fall as levels coarsen: a fractional ring can
 *  want more tiles at a coarser level than at a finer one. */
export function coarsenUntil(level: number, n: number, count: (z: number) => number | null, fits: (n: number, z: number) => boolean): number {
  if (fits(n, level)) return level;
  let best = level, fewest = n;
  for (let z = level - 1; z >= COARSEST; z--) {
    const m = count(z);
    if (m === null || m === 0) break;
    if (fits(m, z)) return z;
    if (m < fewest) {
      best = z;
      fewest = m;
    }
  }
  return best;
}

/** The level at or above `level` whose screen and stand-ins, two payloads a tile, fit `maxBytes` beside the `floor`
 *  tiles, at `bytesPerTile` each, a screen tile that is a floor tile counted once; and what the view wants there.
 *  Without `bytesPerTile`, `level`. A scheme with `shownCount` lists only the level chosen, and a level a screen tile
 *  of which could be a floor tile where only that would let it fit. */
export function levelUnderBytes<K, V>(
  scheme: TileScheme<K, V>, view: V, level: number, floor: readonly K[], bytesPerTile: number | undefined, maxBytes: number,
): { level: number; wanted: readonly WantedTile<K>[] } {
  if (bytesPerTile === undefined) return { level, wanted: scheme.wanted(view, level) };
  const listed = new Map<number, readonly WantedTile<K>[]>();
  const list = (z: number): readonly WantedTile<K>[] | null => {
    const ws = listed.get(z) ?? (z === level ? scheme.wanted(view, z) : wantedOrNull(scheme, view, z, true));
    if (ws !== null) listed.set(z, ws);
    return ws;
  };
  const count = (z: number): number | null => {
    if (scheme.shownCount) return shownOrNull(scheme, view, z);
    const ws = list(z);
    return ws === null ? null : ws.reduce((n, w) => (w.ring ? n : n + 1), 0);
  };
  const floorIds = new Set(floor.map((k) => scheme.idOf(k)));
  const floorAt = new Map<number, number>();
  for (const k of floor) floorAt.set(scheme.levelOf(k), (floorAt.get(scheme.levelOf(k)) ?? 0) + 1);
  const fitsWith = (n: number, shared: number) => (2 * n + floor.length - shared) * bytesPerTile <= maxBytes;
  const fits = (n: number, z: number) => {
    if (fitsWith(n, 0)) return true;
    if (!fitsWith(n, Math.min(n, floorAt.get(z) ?? 0))) return false;
    const ws = list(z);
    return ws !== null && fitsWith(n, sharedWithFloor(scheme, ws, floorIds));
  };
  const z = coarsenUntil(level, count(level) ?? 0, count, fits);
  return { level: z, wanted: listed.get(z) ?? scheme.wanted(view, z) };
}

/** How many of the tiles on screen in `wanted` are floor tiles. */
export function sharedWithFloor<K>(scheme: TileScheme<K, unknown>, wanted: readonly WantedTile<K>[], floorIds: ReadonlySet<string>): number {
  let n = 0;
  for (const w of wanted) if (!w.ring && floorIds.has(scheme.idOf(w.key))) n++;
  return n;
}
