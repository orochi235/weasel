/**
 * The level a stream loads a view at: its own, or a coarser one where the view would want more tiles than
 * it may hold, or keys the scheme cannot name.
 */
import { COARSEST, coarsenUntil, shownOrNull, wantedOrNull } from './pyramidLevel';
import type { TileScheme, WantedTile } from './scheme';

/** `coarsenUntil` from the first level `count` answers, at or coarser than `from`, or else finer up to `top`. Null
 *  where it answers none. */
function coarsenNamed(from: number, top: number, count: (z: number) => number | null, fits: (n: number) => boolean): number | null {
  const search = (z: number) => {
    const n = count(z);
    return n === null ? null : coarsenUntil(z, n, count, fits);
  };
  let found = search(from);
  for (let z = from - 1; found === null && z >= COARSEST; z--) found = search(z);
  for (let z = from + 1; found === null && z <= top; z++) found = search(z);
  return found;
}

/** What `view` wants at the finest level at or coarser than `level` where that is at most `cap` tiles, or where no level
 *  fits, at the one wanting the fewest, the finest of those on a tie. Levels the scheme cannot name (a `RangeError`)
 *  are passed over; where it can name none, its error is thrown. Without `ring`, the ring is neither counted nor listed. */
export function wantedUnderCount<K, V>(
  scheme: TileScheme<K, V>, view: V, level: number, cap: number, ring: boolean,
): readonly WantedTile<K>[] {
  const listed = new Map<number, readonly WantedTile<K>[] | null>();
  const list = (z: number): readonly WantedTile<K>[] | null => {
    let ws = listed.get(z);
    if (ws === undefined) {
      ws = wantedOrNull(scheme, view, z, ring);
      // A scheme may list the ring all the same.
      if (ws !== null && !ring) ws = ws.filter((w) => !w.ring);
      listed.set(z, ws);
    }
    return ws;
  };
  const shown = (z: number) => shownOrNull(scheme, view, z);
  const under = (n: number) => n <= cap;
  // The search starts where the view's scale puts it, and by what is on screen alone where the scheme can count that, so
  // a far zoom-out never lists a huge level. Neither changes the answer: the walk below goes back to `level`.
  const guess = scheme.levelFor(view, undefined);
  const start = Number.isFinite(guess) ? Math.min(level, guess) : level;
  const byScreen = scheme.shownCount ? coarsenNamed(start, level, shown, under) : null;
  const z = coarsenNamed(byScreen ?? start, level, (l) => list(l)?.length ?? null, under);
  // The scheme can name no level: listing one outright says why.
  if (z === null) return scheme.wanted(view, start, ring);
  let wanted = list(z)!;
  // A ring's count can rise and fall between levels, so a level that wants too many is passed over. What is on screen
  // never falls going finer, since every tile on screen holds one, so the walk ends once that alone is too many.
  for (let f = z + 1; f <= level; f++) {
    const most = Math.max(cap, wanted.length);
    if ((shown(f) ?? 0) > most) break;
    const finer = list(f);
    if (finer === null || finer.filter((w) => !w.ring).length > most) break;
    if (finer.length <= most) wanted = finer;
  }
  return wanted;
}
