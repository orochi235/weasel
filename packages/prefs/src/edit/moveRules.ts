import { setOwn } from '@weasel-js/registry';
import { isPrefLeaf, type PrefAlias } from '../index';
import {
  childrenOf, editChildren, joinPath, keyOf, keysOf, nodeAt, outermost, parentPath, pathOf, type ChildMap, type SchemaNode, type SchemaRoot, type SchemaTarget,
} from './schemaTree';
import { claimLeafKeys, claimTopSectionKey, holdsValue, keyFor, keysTakenAt, leafClaims, panelScopeAt, uniqueLeafKey } from './schemaKeys';
import { valueRootsAt } from './valuePaths';

/** The tree paths of the aliases showing a value at or beneath one of `values`; at one only, where it is `exact`. */
export function aliasesOf(root: SchemaRoot, values: ReadonlyArray<readonly [path: string, exact: boolean]>): string[] {
  const out: string[] = [];
  const walk = (node: SchemaNode, path: string | null): void => {
    if (path !== null && isPrefLeaf(node) && node.kind === 'alias') {
      const of = (node as PrefAlias).of;
      if (values.some(([v, exact]) => of === v || (!exact && of.startsWith(`${v}.`)))) out.push(path);
    }
    for (const [key, kid] of Object.entries(childrenOf(node) ?? {})) walk(kid, joinPath(path, key));
  };
  walk(root, null);
  return out;
}

/** Whether `key` is one an object lists before all its others, in number order, wherever it was set: an array index. */
export const isIndexKey = (key: string): boolean => /^(?:0|[1-9]\d*)$/.test(key) && Number(key) < 2 ** 32 - 1;

/** Why an object cannot list `keys` in this order, which puts an index key ({@link isIndexKey}) after another key or
 *  a larger index; `null` when it can. */
export function orderProblem(keys: readonly string[]): string | null {
  let last: string | undefined;
  for (const key of keys) {
    if (last !== undefined && isIndexKey(key) && (!isIndexKey(last) || Number(key) < Number(last))) {
      return `"${key}" cannot sit after "${last}": a number key is always listed first, in number order.`;
    }
    last = key;
  }
  return null;
}

/** Whether the node at `path` is an `object` leaf or lies inside one, where no alias can show a field. */
const inObject = (root: SchemaRoot, path: string | null): boolean =>
  path !== null && keysOf(path).some((_, i, keys) => {
    const node = nodeAt(root, pathOf(keys.slice(0, i + 1)));
    return node !== undefined && isPrefLeaf(node);
  });

/**
 * Why the nodes at `paths` cannot move to `target`; `null` when they can, as far as these rules go: a setting with an
 * alias, or one under it, cannot go into an `object` leaf, whose fields no alias can show; and the moved keys cannot
 * sit where an object would list them elsewhere ({@link orderProblem}), after resolving key collisions.
 */
export function moveProblem(root: SchemaRoot, paths: readonly string[], target: SchemaTarget): string | null {
  const tops = outermost(paths);
  const dest = target.parentPath;
  if (inObject(root, dest)) {
    const values = tops.flatMap((p) => {
      const node = nodeAt(root, p);
      return node ? valueRootsAt(root, p, node) : [];
    });
    const shown = aliasesOf(root, values)[0];
    if (shown !== undefined) return `"${shown}" is an alias of what moves, and no alias can show a field of an object.`;
  }
  if (dest !== null && tops.some((path) => dest === path || dest.startsWith(`${path}/`))) return 'cannot move a node into itself';
  return planMove(root, tops, target).problem;
}

/** The destination order and entries after lifting the source rows and claiming their new keys. */
export function planMove<R extends SchemaRoot>(root: R, paths: readonly string[], target: SchemaTarget) {
  const dest = target.parentPath;
  const original = Object.keys(childrenOf(nodeAt(root, dest) ?? root) ?? {});
  let lifted = root;
  let shift = 0;
  const moving = paths.flatMap((path) => {
    const node = nodeAt(root, path);
    if (!node) return [];
    const key = keyOf(path);
    const parent = parentPath(path);
    if (parent === dest && original.indexOf(key) < target.index) shift++;
    lifted = editChildren(lifted, parent, (kids) => {
      const { [key]: _removed, ...rest } = kids;
      return rest;
    });
    return [{ key, node }];
  });
  const host = nodeAt(lifted, dest) ?? lifted;
  const taken: ChildMap = { ...keysTakenAt(lifted, dest, false) };
  const leafKeys: ChildMap = { ...keysTakenAt(lifted, dest, true) };
  const panel = panelScopeAt(lifted, dest);
  const entries = moving.map(({ key, node }): [string, SchemaNode] => {
    const placed = isPrefLeaf(node)
      ? uniqueLeafKey(leafClaims(leafKeys, taken), keyFor(host, node, key), holdsValue(node))
      : claimTopSectionKey(taken, leafKeys, key, node, panel);
    const next = claimLeafKeys(node, leafKeys, panel);
    setOwn(taken, placed, next);
    if (isPrefLeaf(next)) setOwn(leafKeys, placed, next);
    return [placed, next];
  });
  const wanted = Object.keys(childrenOf(host) ?? {});
  const index = Math.max(0, Math.min(target.index - shift, wanted.length));
  wanted.splice(index, 0, ...entries.map(([key]) => key));
  return { lifted, entries, index, problem: orderProblem(wanted) };
}
