import { isPrefLeaf, type PrefAlias } from '../index';
import { childrenOf, joinPath, keysOf, nodeAt, outermost, pathOf, type SchemaNode, type SchemaRoot, type SchemaTarget } from './schemaTree';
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

/** Whether the node at `path` is an `object` leaf or lies inside one, where no alias can show a field. */
const inObject = (root: SchemaRoot, path: string | null): boolean =>
  path !== null && keysOf(path).some((_, i, keys) => {
    const node = nodeAt(root, pathOf(keys.slice(0, i + 1)));
    return node !== undefined && isPrefLeaf(node);
  });

/**
 * Why the nodes at `paths` cannot move to `target`; `null` when they can, as far as this rule goes: a setting with an
 * alias, or one under it, cannot go into an `object` leaf, whose fields no alias can show.
 */
export function moveProblem(root: SchemaRoot, paths: readonly string[], target: SchemaTarget): string | null {
  if (!inObject(root, target.parentPath)) return null;
  const values = outermost(paths).flatMap((p) => {
    const node = nodeAt(root, p);
    return node ? valueRootsAt(root, p, node) : [];
  });
  const shown = aliasesOf(root, values)[0];
  return shown === undefined ? null : `"${shown}" is an alias of what moves, and no alias can show a field of an object.`;
}
