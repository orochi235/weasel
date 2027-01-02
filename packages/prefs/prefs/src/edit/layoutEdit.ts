import { isPrefLeaf, prefHoldsValue } from '../index';
import { childrenOf, joinPath, outermost, parentPath, rekeyed, removeNode, shiftNodes, type SchemaNode, type SchemaRoot, type SchemaTarget } from './schemaEdit';
import { rebaseLayoutConditions } from './valuePaths';

// A layout's pointers name value paths in its dialog, which no path in the layout's own tree is. `renameKey`,
// `moveNodes`, and `removeNodes` take one for the other, and rewrite or remove pointers that named something else.

export function renameLayoutKey<R extends SchemaRoot>(layout: R, path: string, next: string): R {
  const renamed = rekeyed(layout, path, next);
  return renamed === layout ? layout : rebaseLayoutConditions(renamed, layout, [[path, joinPath(parentPath(path), next)]]);
}

/** As `moveNodes`: the tree, `layout` itself when nothing ends up anywhere new, and each moved node's old path in `from` beside its new one in `paths`. */
export function moveLayoutNodes<R extends SchemaRoot>(
  layout: R, paths: readonly string[], target: SchemaTarget,
): { root: R; from: string[]; paths: string[] } {
  const moved = shiftNodes(layout, paths, target);
  if (moved.root === layout) return moved;
  const rows = moved.from.map((from, i) => [from, moved.paths[i]] as const);
  return { ...moved, root: rebaseLayoutConditions(moved.root, layout, rows) };
}

/** `layout` without the nodes at `paths`; one beneath another goes with it. */
export function removeLayoutNodes<R extends SchemaRoot>(layout: R, paths: readonly string[]): R {
  return outermost(paths).reduce((root, path) => removeNode(root, path), layout);
}

type Setting = [path: string, leaf: SchemaNode];

/** Every leaf under `root` that holds a value, by its path in the tree, a field of one among them. */
function settingsIn(root: SchemaRoot): Setting[] {
  const out: Setting[] = [];
  const walk = (node: SchemaNode, path: string | null): void => {
    for (const [key, child] of Object.entries(childrenOf(node) ?? {})) {
      const at = joinPath(path, key);
      if (isPrefLeaf(child) && prefHoldsValue(child)) out.push([at, child]);
      walk(child, at);
    }
  };
  walk(root, null);
  return out;
}

/**
 * Whether `next` holds a setting `layout` did not. A layout points at settings and a dialog holds them, so one is
 * not added here. One a draft edited by hand already holds is still the layout's: it is edited where it sits, a new
 * object at its path, and carried by a move or by a new key above it as the same object at another path. Each
 * setting `layout` held answers for one of `next`'s, so `next` gains one when no pairing answers for them all.
 */
export function gainsSetting(layout: SchemaRoot, next: SchemaRoot): boolean {
  const [had, has] = [settingsIn(layout), settingsIn(next)];
  const answers = ([path, leaf]: Setting, [at, held]: Setting): boolean => path === at || leaf === held;
  // Which of `has` each of `had` answers for, paired by augmenting paths so a setting taken first can yield.
  const answering: Array<number | undefined> = had.map(() => undefined);
  const pair = (i: number, tried: Set<number>): boolean => had.some((old, j) => {
    if (tried.has(j) || !answers(old, has[i]!)) return false;
    tried.add(j);
    const taken = answering[j];
    if (taken !== undefined && !pair(taken, tried)) return false;
    answering[j] = i;
    return true;
  });
  return has.some((_, i) => !pair(i, new Set()));
}
