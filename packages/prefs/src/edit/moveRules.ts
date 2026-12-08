import { isPrefLeaf, type PrefAlias } from '../index';
import {
  childrenOf, joinPath, keyOf, keysOf, nodeAt, outermost, parentPath, pathOf, type SchemaNode, type SchemaRoot, type SchemaTarget,
} from './schemaTree';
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
 * sit where an object would list them elsewhere ({@link orderProblem}), as a moved key keeps its own.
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
  const keys = Object.keys(childrenOf(nodeAt(root, dest) ?? root) ?? {});
  const here = (p: string): boolean => parentPath(p) === dest;
  const shift = tops.filter((p) => here(p) && keys.indexOf(keyOf(p)) < target.index).length;
  const staying = keys.filter((k) => !tops.some((p) => here(p) && keyOf(p) === k));
  staying.splice(Math.max(0, target.index - shift), 0, ...tops.map(keyOf));
  return orderProblem(staying);
}
