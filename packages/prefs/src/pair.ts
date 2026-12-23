import { prefPairRows, type PrefLeaf } from '@weasel-js/prefs-schema';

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
  const pairs = prefPairRows(leaves.filter((entry) => entry !== undefined));
  const visible = new Set(leaves.flatMap((entry) => entry ? [entry[0]] : []));
  const keys = leaves.map((entry) => (entry === undefined ? undefined : pairs.get(entry[0])));
  const runs: PairRun<T>[] = [];
  for (let i = 0; i < items.length; ) {
    // A row starts at the leaf declaring it: partners next to each other without it share none.
    const pair = keys[i] !== undefined && leaves[i]![0] === keys[i]!.key ? keys[i] : undefined;
    let j = i + 1;
    // Each member's own partners follow it on the row, so a chain of pairs reads as one.
    const order = partnersOf(leaves[i]).filter((path) => visible.has(path));
    while (pair !== undefined && keys[j]?.key === pair.key && leaves[j]?.[0] === order[j - i - 1]) {
      order.push(...partnersOf(leaves[j]).filter((path) => visible.has(path)));
      j += 1;
    }
    runs.push(j - i > 1 ? { items: items.slice(i, j), pair } : { items: [items[i]!] });
    i = j;
  }
  return runs;
}

/** The paths the leaf of `entry` pairs with, in order. */
function partnersOf(entry: readonly [path: string, leaf: PrefLeaf] | undefined): readonly string[] {
  const partners = entry?.[1].pair?.with;
  return typeof partners === 'string' ? [partners] : partners ?? [];
}
