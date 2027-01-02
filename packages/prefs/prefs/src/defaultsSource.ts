import { emptyValueGroups } from './valuesTree';
import type { PrefsCssSource } from './css';
import { type PrefGroup, prefHoldsValue, prefLeaves } from '@weasel-js/prefs-schema';
import { snapshotOf, unsetHeldOf } from './snapshot';
import { readValue, valuesAt } from './readAt';
import { lineageSource } from './lineageSource';
import { prefSelectors, prefReadSelectors, prefSelectorGroups, admittedSelectors } from './splitCheck';

/** A schema's defaults, read like a store with nothing saved. */
export function createDefaultsSource(schema: PrefGroup): PrefsCssSource {
  const leaves = new Map([...prefLeaves(schema)].filter(([, leaf]) => prefHoldsValue(leaf)));
  const admitted = admittedSelectors(schema);
  const { chainOf } = lineageSource(leaves, admitted);
  const source = {
    leaves, emptyGroups: emptyValueGroups(schema), selectors: prefSelectors(leaves), readSelectors: prefReadSelectors(leaves),
    admitted, groups: prefSelectorGroups(leaves), chainOf,
  };
  const held = new Map([...leaves].map(([path, leaf]) => [path, unsetHeldOf(source, leaf)]));
  const now = snapshotOf(source, { held, unset: new Set(leaves.keys()), auto: new Set() });
  return {
    schema,
    values: (read) => read?.at ? valuesAt(source, now, read.at) : now.tree,
    scope: (path) => now.scopes.get(path),
    get: (path, read) => readValue(source, now, path, read),
    chainOf,
  };
}
