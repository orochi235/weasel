// What a store reads at one snapshot under options or weights a caller names,
// in place of the selectors' own.

import { compositeKey, getOwn } from '@weasel-js/registry';
import type { PrefSelection, PrefWeights } from '@weasel-js/prefs-schema';
import { assignPrefValueAt, selectionWeights } from '@weasel-js/prefs-schema/internal';
import { readSelectorsOf, resolveHeld, resolveSelection, selectionAt, valueUnder, weightsUnder, type Snapshot, type SnapshotSource } from './snapshot';

/** What each selector itself reads under `at`, which resolves to `selection`: the same, but the option it would be at
 *  unnamed where `at` names a group or the shared value, which it is never set to. */
function selectorsUnder(source: SnapshotSource, now: Snapshot, at: PrefSelection, selection: PrefSelection): PrefSelection {
  const selectors = readSelectorsOf(source);
  const named = Object.entries(at);
  const settable = named.filter(([path, option]) => selectors.get(path)?.includes(option) ?? true);
  return settable.length === named.length ? selection : resolveSelection(source, now.held, Object.fromEntries(settable));
}

/** The value of the leaf at `path`: its current one, or the one `read` names. */
export function readValue(
  source: SnapshotSource,
  now: Snapshot,
  path: string,
  read?: { at?: PrefSelection; weights?: PrefWeights },
): unknown {
  if (!read?.weights && !read?.at) return now.byPath.get(path);
  const leaf = source.leaves.get(path);
  if (!leaf) return undefined;
  const selectors = readSelectorsOf(source);
  const selection = read.at ? resolveSelection(source, now.held, read.at) : now.selection;
  const option = read.at && getOwn(read.at, path);
  const options = selectors.get(path);
  if (read.at && options && (!read.weights || (option !== undefined && options.includes(option)))) {
    return getOwn(selectorsUnder(source, now, read.at, selection), path);
  }
  const weights = weightsUnder(selectors, selection, read.weights ?? {}, source.admitted);
  return resolveHeld(source, leaf, now.held.get(path), weights);
}

/** The tree as `now` reads with each selector `at` names set to the option it gives: one object for the snapshot and
 *  the options named. */
export function valuesAt(source: SnapshotSource, now: Snapshot, at: PrefSelection): Record<string, unknown> {
  const named = Object.entries(selectionAt(readSelectorsOf(source), {}, at, source.admitted, source.groups));
  if (named.length === 0) return now.tree;
  const key = compositeKey(named.sort(([a], [b]) => (a < b ? -1 : 1)).flat());
  const known = now.underAt.get(key);
  if (known) return known;
  const selection = resolveSelection(source, now.held, at);
  const chosen = selectorsUnder(source, now, at, selection);
  const weights = selectionWeights(selection);
  const tree: Record<string, unknown> = {};
  for (const [path, leaf] of source.leaves) {
    assignPrefValueAt(tree, path, valueUnder(source, path, leaf, now.held.get(path), chosen, weights));
  }
  now.underAt.set(key, tree);
  return tree;
}
