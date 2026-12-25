/**
 * A key for each of a list's cuts that stays with its cut across moves, insertions, and removals: what a list holds
 * the focused cut by, and what the DOM list keys its bars with.
 */
/** A list's cuts as of a render, and the key each slot's cut drew with. */
export interface CutKeyState {
  cuts: readonly string[];
  keys: readonly number[];
  /** The key the next new cut takes. */
  next: number;
}

/**
 * Each cut's key for `cuts`, carried from `prev`: a cut still present keeps its key wherever its slot now is, a cut
 * new to a slot whose old cut is gone takes that key, as a move does, and any other cut takes a fresh one.
 */
export function cutKeysFor(prev: CutKeyState, cuts: readonly string[]): CutKeyState {
  const taken = new Set<number>();
  const claim = (key: number | undefined): number | undefined => {
    if (key === undefined || taken.has(key)) return undefined;
    taken.add(key);
    return key;
  };
  const kept = cuts.map((cut) => {
    const was = prev.cuts.indexOf(cut);
    return was < 0 ? undefined : claim(prev.keys[was]);
  });
  let next = prev.next;
  const keys = kept.map((key, slot) => {
    if (key !== undefined) return key;
    const left = prev.cuts[slot];
    const moved = left !== undefined && !cuts.includes(left) ? claim(prev.keys[slot]) : undefined;
    return moved ?? claim(next++)!;
  });
  return { cuts, keys, next };
}

/** No cuts yet: where a list's keys start. */
export const NO_CUT_KEYS: CutKeyState = { cuts: [], keys: [], next: 0 };
