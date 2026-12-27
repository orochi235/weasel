import type { PrefLeaf } from '@weasel-js/prefs-schema';

/** Neighboring items one row draws, in {@link pairRuns}' answer. */
export interface PairRun<T> {
  items: T[];
  /** The pairing the items share: the path of the leaf that declared it, and what the row reads. Absent on a
   *  run of one, which is no pair. */
  pair?: { key: string; label: string };
}

/**
 * `items` as the rows they draw, in order: each leaf a `pair` names joins the row of the leaf naming it where
 * the two are neighbors, and every other item is a run of its own. `leafOf` gives an item's leaf and the path a
 * `pair` would name it by, or nothing for an item that shares no row, which ends a run.
 */
export function pairRuns<T>(
  items: readonly T[],
  leafOf: (item: T) => readonly [path: string, leaf: PrefLeaf] | undefined,
): PairRun<T>[] {
  const leaves = items.map(leafOf);
  const visible = new Set(leaves.flatMap((entry) => entry ? [entry[0]] : []));
  const runs: PairRun<T>[] = [];
  for (let i = 0; i < items.length; ) {
    const end = runEnd(leaves, i, visible);
    const start = leaves[i];
    runs.push(start && end - i > 1
      ? { items: items.slice(i, end), pair: { key: start[0], label: start[1].pair?.label ?? start[1].name } }
      : { items: [items[i]!] });
    i = end;
  }
  return runs;
}

type LeafEntry = readonly [path: string, leaf: PrefLeaf] | undefined;

/** The index past the row the item at `start` begins: each item after it that is the next partner of a leaf in the row,
 *  whichever leaf that is. */
function runEnd(leaves: readonly LeafEntry[], start: number, visible: ReadonlySet<string>): number {
  const row = new Set(leaves[start] ? [leaves[start][0]] : []);
  const nextPartner = (entry: LeafEntry): string | undefined => partnersOf(entry).find((path) => visible.has(path) && !row.has(path));
  let end = start + 1;
  for (; end < leaves.length; end += 1) {
    const path = leaves[end]?.[0];
    if (path === undefined || !leaves.slice(start, end).some((entry) => nextPartner(entry) === path)) break;
    row.add(path);
  }
  return end;
}

/** The paths the leaf of `entry` pairs with, in order. */
function partnersOf(entry: LeafEntry): readonly string[] {
  const partners = entry?.[1].pair?.with;
  return typeof partners === 'string' ? [partners] : partners ?? [];
}
