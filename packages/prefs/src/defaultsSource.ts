import { getOwn } from '@weasel-js/registry';
import type { PrefsCssSource } from './css';
import { type PrefGroup, prefHoldsValue, prefLeaves, isPrefScope, type PrefSelection } from '@weasel-js/prefs-schema';
import { assignPrefValueAt, selectionWeights } from '@weasel-js/prefs-schema/internal';
import { resolveHeld, selectionAt, unsetHeldOf } from './snapshot';
import { lineageSource } from './lineageSource';
import { prefSelectors, prefReadSelectors, prefSelectorGroups, admittedSelectors } from './splitCheck';

/**
 * A schema's defaults read the way a store at defaults reads them, a split
 * default by its `defaultScope` and a leaf that starts auto at its `auto.value` — what `prefsCss` needs to write a schema's
 * stylesheet with no store and no storage, at build time say.
 */
export function createDefaultsSource(schema: PrefGroup): PrefsCssSource {
  const leaves = new Map([...prefLeaves(schema)].filter(([, leaf]) => prefHoldsValue(leaf)));
  const selectors = prefSelectors(leaves);
  const admitted = admittedSelectors(schema);
  const groups = prefSelectorGroups(leaves);
  const { chainOf } = lineageSource(leaves, admitted);
  const source = { selectors, admitted, groups, readSelectors: prefReadSelectors(leaves), chainOf };
  const held = new Map([...leaves].map(([path, leaf]) => [path, unsetHeldOf(source, leaf)]));
  const own: PrefSelection = Object.fromEntries([...selectors.keys()].map((path) => [path, held.get(path) as string]));

  const read = (path: string, selection: PrefSelection): unknown => {
    const leaf = leaves.get(path);
    if (!leaf) return undefined;
    const option = getOwn(selection, path);
    // A read under a group or the shared value, which no selector is set to, leaves the selector as it is.
    if (selectors.has(path)) return option !== undefined && selectors.get(path)!.includes(option) ? option : getOwn(own, path);
    return resolveHeld(source, leaf, held.get(path), selectionWeights(selection));
  };

  return {
    schema,
    values: (options) => {
      const selection = options?.at ? selectionAt(selectors, own, options.at, admitted, groups) : own;
      const tree: Record<string, unknown> = {};
      for (const path of leaves.keys()) assignPrefValueAt(tree, path, read(path, selection));
      return tree;
    },
    scope: (path) => {
      const value = held.get(path);
      return isPrefScope(value) ? value : undefined;
    },
    get: (path) => read(path, own),
    chainOf,
  };
}
