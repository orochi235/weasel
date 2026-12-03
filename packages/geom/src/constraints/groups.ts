/**
 * Constraints split into groups that share no anchor, directly or through
 * others: each group can hold or fail independently of the rest.
 */

import { constraintAnchors, type PathConstraint } from './types';

/** The constraints at `indices` grouped by shared anchors, as lists of indices into `constraints`. */
export function constraintGroups(constraints: readonly PathConstraint[], indices: readonly number[]): number[][] {
  const parent = new Map<number, number>();
  const find = (a: number): number => {
    let r = a;
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
    parent.set(a, r);
    return r;
  };
  for (const i of indices) {
    const [first, ...rest] = constraintAnchors(constraints[i]);
    for (const a of rest) parent.set(find(a), find(first));
  }
  const groups = new Map<number, number[]>();
  for (const i of indices) {
    const root = find(constraintAnchors(constraints[i])[0]);
    let g = groups.get(root);
    if (!g) groups.set(root, (g = []));
    g.push(i);
  }
  return [...groups.values()];
}
