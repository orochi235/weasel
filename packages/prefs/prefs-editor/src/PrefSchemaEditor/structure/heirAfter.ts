import { childrenOf, isUnder, joinPath, keysOf, looseKeys, nodeAt, type SchemaNode, type SchemaRoot } from '@weasel-js/prefs/edit';
import { heirOf, type FocusRow } from '@weasel-js/ui';

/** The rows of one of the two trees that draw a schema: the root's `keys` it lists, and which of its branches are open. */
export interface DrawnRows {
  keys: ReadonlySet<string>;
  open(path: string): boolean;
}

/**
 * The rows of the tree the nodes at `paths` are picked in: the structure tree's, with `expanded` open, or the unplaced
 * list's where every one is on no page. That list folds on its own, and starts with every branch open. `pageless` is
 * `holdsPages`'s.
 */
export function rowsAround(root: SchemaRoot, paths: readonly string[], expanded: ReadonlySet<string>, pageless: boolean): DrawnRows {
  const loose = new Set(looseKeys(root, pageless));
  if (paths.length > 0 && paths.every((p) => loose.has(keysOf(p)[0]!))) return { keys: loose, open: () => true };
  return { keys: new Set(Object.keys(childrenOf(root) ?? {}).filter((k) => !loose.has(k))), open: (path) => expanded.has(path) };
}

/** The row that takes over once `paths` are removed, as the tree hands focus on ({@link heirOf}) over the rows `drawn`
 *  in it, so the selection lands where focus does; removed rows a fold hides hand on to the row folding
 *  them. `filtered`, the rows a filter keeps, draws only those, each branch open. `null` when nothing is left. */
export function heirAfter(
  root: SchemaRoot, drawn: DrawnRows, paths: readonly string[], filtered: ReadonlySet<string> | null = null,
): string | null {
  const rows: FocusRow[] = [];
  const walk = (node: SchemaNode, parent: string | null): void => {
    for (const [key, child] of Object.entries(childrenOf(node) ?? {})) {
      if (parent === null && !drawn.keys.has(key)) continue;
      const path = joinPath(parent, key);
      if (filtered !== null && !filtered.has(path)) continue;
      rows.push({ id: path, parentId: parent });
      if (filtered !== null || drawn.open(path)) walk(child, path);
    }
  };
  walk(root, null);
  const gone = (id: string) => paths.some((p) => id === p || isUnder(id, p));
  const first = rows.find((r) => gone(r.id));
  if (first) return heirOf(rows, first.id, (id) => !gone(id));
  // Folded away, the removed rows hand on to the innermost drawn row that holds the first of them.
  let holder: string | null = null;
  for (const { id } of rows) {
    if (paths.some((p) => isUnder(p, id)) && (holder === null || isUnder(id, holder))) holder = id;
  }
  return holder;
}

/** The outermost paths of `before` that `after` no longer holds: what a removal took, cascades included. */
export function removedPaths(before: SchemaRoot, after: SchemaRoot): string[] {
  const out: string[] = [];
  const walk = (node: SchemaNode, parent: string | null): void => {
    for (const [key, child] of Object.entries(childrenOf(node) ?? {})) {
      const path = joinPath(parent, key);
      if (nodeAt(after, path) === undefined) out.push(path);
      else walk(child, path);
    }
  };
  walk(before, null);
  return out;
}
