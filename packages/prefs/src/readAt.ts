// What a store reads at one snapshot under options or weights a caller names,
// in place of the selectors' own.

import { compositeKey, getOwn } from '@weasel-js/registry';
import type { PrefSelection, PrefWeights } from '@weasel-js/prefs-schema';
import { assignPrefValueAt, selectionWeights } from '@weasel-js/prefs-schema/internal';
import { readSelectorsOf, resolveHeld, resolveSelection, selectionAt, selectorOption, weightsUnder, type Snapshot, type SnapshotSource } from './snapshot';

/** The option the enum selector at `path` itself reads under `at`, which resolves to `selection`: where `at` names it at
 *  a group or the shared value, which it is never set to, the one it is at under the rest of `at`. */
function optionUnder(source: SnapshotSource, now: Snapshot, at: PrefSelection, selection: PrefSelection, path: string): string | undefined {
  const named = getOwn(at, path);
  if (named === undefined) return selectorOption(source, now, path, selection);
  if (readSelectorsOf(source).get(path)!.includes(named)) return getOwn(selection, path);
  const others = Object.fromEntries(Object.entries(at).filter(([selector]) => selector !== path));
  return selectorOption(source, now, path, resolveSelection(source, now.selectorsHeld, others));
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
  const selection = read.at ? resolveSelection(source, now.selectorsHeld, read.at) : now.selection;
  const option = read.at && getOwn(read.at, path);
  const options = selectors.get(path);
  if (read.at && options && (!read.weights || (option !== undefined && options.includes(option)))) {
    return optionUnder(source, now, read.at, selection, path);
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
  const selection = resolveSelection(source, now.selectorsHeld, at);
  const weights = selectionWeights(selection);
  const selectors = readSelectorsOf(source);
  const tree: Record<string, unknown> = {};
  for (const [path, leaf] of source.leaves) {
    const value = selectors.has(path) ? optionUnder(source, now, at, selection, path) : resolveHeld(source, leaf, now.held.get(path), weights);
    assignPrefValueAt(tree, path, value);
  }
  now.underAt.set(key, tree);
  return tree;
}
