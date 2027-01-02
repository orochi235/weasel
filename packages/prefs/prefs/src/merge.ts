import { type PrefGroup, isPrefLeaf, type PrefLeaf } from '@weasel-js/prefs-schema';
import { setOwnPrefValue } from '@weasel-js/prefs-schema/internal';
import { getOwn } from '@weasel-js/registry';

import { admittedSelectors } from './splitCheck';

type Child = PrefLeaf | PrefGroup;

function mergeChildren(into: Record<string, Child>, from: Record<string, Child>, at: string): void {
  for (const [key, child] of Object.entries(from)) {
    const path = at === '' ? key : `${at}.${key}`;
    const held = getOwn(into, key);
    if (held === undefined) {
      setOwnPrefValue(into, key, child);
    } else if (!isPrefLeaf(held) && !isPrefLeaf(child)) {
      const children = { ...held.children };
      mergeChildren(children, child.children, path);
      setOwnPrefValue(into, key, { ...held, children });
    } else {
      throw new Error(`mergePrefGroups: two groups give "${path}", and one of them is a leaf`);
    }
  }
}

/**
 * One group named `name` holding every child of `groups`. Groups at the same
 * key merge, the first one's own fields kept; a leaf meeting anything at the
 * same key throws. The result admits every selector any of `groups` admits.
 * Composes schemas that each add to the same areas, such as the kit settings
 * groups that `ui` and `core` both give a `targets` group.
 */
export function mergePrefGroups(name: string, ...groups: readonly PrefGroup[]): PrefGroup {
  const children: Record<string, Child> = {};
  for (const group of groups) mergeChildren(children, group.children, '');
  const admits = [...new Set(groups.flatMap((group) => group.admits ?? []))];
  if (admits.length === 0) return { name, children };
  const merged = { name, children, admits };
  const admitted = admittedSelectors(merged);
  for (const path of admits) {
    if (!admitted.has(path)) throw new Error(`mergePrefGroups: the admitted selector "${path}" is also a leaf`);
  }
  return merged;
}
