/**
 * Where a finer stand-in can be: the tiles a search below the screen may descend into, collected from
 * what is held, so the search follows paths to held tiles rather than every empty quadrant.
 */
import type { HeldTile } from './cache';
import type { TileScheme } from './scheme';

/** Every tile at or finer than `level` with a tile below it that a finer search may draw (a held tile within `levels`
 *  below `level`, or past them a floor tile), by id, with its children. A tile whose children the scheme cannot name
 *  (a `RangeError` from `childrenOf`) is left out, and so is the rest of that walk above it: the search falls through
 *  to a coarser stand-in there, since a part of a tile's children cannot be drawn without naming their siblings. */
export function pathsToHeld<K>(
  scheme: TileScheme<K, unknown>, tiles: Iterable<HeldTile<K, unknown>>, isFloor: (id: string) => boolean,
  level: number, levels: number,
): Map<string, readonly K[]> {
  const out = new Map<string, readonly K[]>();
  for (const t of tiles) {
    const below = scheme.levelOf(t.key) - level;
    if (!(below > 0) || (below > levels && !isFloor(t.id))) continue;
    for (let k = scheme.parentOf(t.key); k !== null && scheme.levelOf(k) >= level; k = scheme.parentOf(k)) {
      const id = scheme.idOf(k);
      // Every walk runs up to `level`, so one that meets an earlier walk's path has the rest of it.
      if (out.has(id)) break;
      const children = childrenOrNull(scheme, k);
      if (children === null) break;
      out.set(id, children);
    }
  }
  return out;
}

function childrenOrNull<K>(scheme: TileScheme<K, unknown>, key: K): readonly K[] | null {
  try {
    return scheme.childrenOf(key);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
