// What a store reads at one snapshot under options or weights a caller names,
// in place of the selectors' own.

import { compositeKey, getOwn } from '@weasel-js/registry';
import type { PrefSelection, PrefWeights } from '@weasel-js/prefs-schema';
import { assignPrefValueAt, selectionWeights } from '@weasel-js/prefs-schema/internal';
import { readSelectorsOf } from './selectors';
import { resolveHeld, resolveSelection, selectionAt, selectorOption, weightsUnder, type Snapshot, type SnapshotSource } from './snapshot';

/** The weights a read of `source` under `selection` is made with, `weights` being those the caller gave. */
const weightsOf = (source: Omit<SnapshotSource, 'cache'>, selection: PrefSelection, weights: PrefWeights): PrefWeights =>
  weightsUnder(readSelectorsOf(source), selection, weights, source.admitted);

/** The option the enum selector at `path` itself reads under `at` and `weights`, which resolve to `selection`: where `at`
 *  names it at a group or the shared value, which it is never set to, the one it is at under the rest of `at`. */
function optionUnder(source: Omit<SnapshotSource, 'cache'>, now: Snapshot, at: PrefSelection, selection: PrefSelection, path: string, weights: PrefWeights = {}): string | undefined {
  const named = getOwn(at, path);
  if (named === undefined) return selectorOption(source, now, path, selection, weightsOf(source, selection, weights));
  if (readSelectorsOf(source).get(path)!.includes(named)) return getOwn(selection, path);
  const others = Object.fromEntries(Object.entries(at).filter(([selector]) => selector !== path));
  const without = resolveSelection(source, now.selectorsHeld, others, weights);
  return selectorOption(source, now, path, without, weightsOf(source, without, weights));
}

/** The value of the leaf at `path`: its current one, or the one `read` names. */
export function readValue(
  source: Omit<SnapshotSource, 'cache'>,
  now: Snapshot,
  path: string,
  read?: { at?: PrefSelection; weights?: PrefWeights },
): unknown {
  if (!read?.weights && !read?.at) return now.byPath.get(path);
  const leaf = source.leaves.get(path);
  if (!leaf) return undefined;
  const { at = {}, weights = {} } = read;
  const selection = resolveSelection(source, now.selectorsHeld, at, weights);
  // A selector reads the option `selection` settled on, so that what it reads and what it splits agree.
  if (readSelectorsOf(source).has(path)) return optionUnder(source, now, at, selection, path, weights);
  return resolveHeld(source, leaf, now.held.get(path), weightsOf(source, selection, weights));
}

type ValueTree = Record<string, unknown>;
type SelectionTrees = Snapshot['underAt'];

const unusedTree = new FinalizationRegistry<{
  cache: WeakRef<SelectionTrees>;
  key: string;
  tree: WeakRef<ValueTree>;
}>(({ cache, key, tree }) => {
  const entries = cache.deref();
  if (entries?.get(key) === tree) entries.delete(key);
});

/** The tree as `now` reads with each selector `at` names set to the option it gives: one object for the snapshot and
 *  the options named. */
export function valuesAt(source: Omit<SnapshotSource, 'cache'>, now: Snapshot, at: PrefSelection): Record<string, unknown> {
  const named = Object.entries(selectionAt(readSelectorsOf(source), {}, at, source.admitted, source.groups));
  if (named.length === 0) return now.tree;
  const key = compositeKey(named.sort(([a], [b]) => (a < b ? -1 : 1)).flat());
  const known = now.underAt.get(key)?.deref();
  if (known) return known;
  const selection = resolveSelection(source, now.selectorsHeld, at);
  const weights = selectionWeights(selection);
  const selectors = readSelectorsOf(source);
  const tree: Record<string, unknown> = {};
  const branches = new Set<object>([tree]);
  for (const [path, leaf] of source.leaves) {
    const value = selectors.has(path) ? optionUnder(source, now, at, selection, path) : resolveHeld(source, leaf, now.held.get(path), weights);
    assignPrefValueAt(tree, path, value, branches);
  }
  for (const branch of branches) Object.freeze(branch);
  const ref = new WeakRef(tree);
  now.underAt.set(key, ref);
  unusedTree.register(tree, { cache: new WeakRef(now.underAt), key, tree: ref });
  return tree;
}
