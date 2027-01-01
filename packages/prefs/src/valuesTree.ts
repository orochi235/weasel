import { isPrefLeaf, prefHoldsValue, type PrefGroup } from '@weasel-js/prefs-schema';
import { assignPrefValueAt } from '@weasel-js/prefs-schema/internal';
import { setOwn } from '@weasel-js/registry';

/** The schema branches that no stored value can create, built once per source. */
export function emptyValueGroups(schema: PrefGroup): ReadonlyMap<string, object> {
  const groups = new Map<string, object>();
  function visit(group: PrefGroup, prefix: string): object | undefined {
    let hasValue = false;
    const empty = new Map<string, object>();
    for (const [key, child] of Object.entries(group.children)) {
      if (isPrefLeaf(child)) {
        hasValue ||= prefHoldsValue(child);
        continue;
      }
      const path = prefix === '' ? key : `${prefix}.${key}`;
      const branch = visit(child, path);
      if (branch === undefined) hasValue = true;
      else empty.set(key, branch);
    }
    if (hasValue || prefix === '') {
      for (const [key, branch] of empty) groups.set(prefix === '' ? key : `${prefix}.${key}`, branch);
      return undefined;
    }
    const branch: Record<string, unknown> = {};
    for (const [key, child] of empty) setOwn(branch, key, child);
    return Object.freeze(branch);
  }
  visit(schema, '');
  return groups;
}

export function valuesTree(values: Iterable<readonly [string, unknown]>, empty: ReadonlyMap<string, object> | undefined): Record<string, unknown> {
  const tree: Record<string, unknown> = {};
  const branches = new Set<object>([tree]);
  for (const [path, value] of values) assignPrefValueAt(tree, path, value, branches);
  if (empty) for (const [path, branch] of empty) assignPrefValueAt(tree, path, branch, branches);
  for (const branch of branches) Object.freeze(branch);
  return tree;
}
