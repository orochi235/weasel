import {
  isPrefLeaf,
  type PrefCondition,
  type PrefConditionJudge,
  type PrefGroup,
  type PrefLeaf,
} from '@weasel-js/prefs';
import { setOwn } from './path';
import type { ResolvedConfig } from './types';

/** A condition that never holds. */
export const NEVER: PrefCondition = { any: [] };

/**
 * `resolved.group` with each `enableIf` function that fails folded into its node's condition, so a walk of the data
 * conditions answers both. It is folded beside the node's own condition, so a leaf that condition reads stays live as
 * the group's switch. A node its `showIf` hides is left as it is, with no function under it asked: such a function may
 * read config only a shown node's switch puts there. With `along`, only the functions on the way to those paths are
 * asked. `root` is the tree folded into, `resolved.group` or a copy of it a reader has changed (a dialog's, with its
 * own row's `showIf` taken off): every reader of a panel's status folds here, so they agree.
 */
export function withEnableFunctions(
  resolved: ResolvedConfig,
  config: Record<string, unknown>,
  holds: PrefConditionJudge,
  along?: readonly string[],
  root: PrefGroup = resolved.group,
): PrefGroup {
  const fns = resolved.enableIf;
  if (!fns || fns.size === 0) return root;
  const asked = (path: string): boolean =>
    path === '' || !along || along.some((at) => at === path || at.startsWith(`${path}.`));
  const shown = (node: PrefLeaf | PrefGroup, path: string): boolean =>
    (node.showIf === undefined || holds(node.showIf, 'showIf')) &&
    (resolved.showIf.get(path)?.(config, resolved.asker) ?? true);
  const fold = <N extends PrefLeaf | PrefGroup>(node: N, path: string): N => {
    if (!asked(path) || (path !== '' && !shown(node, path))) return node;
    const fn = fns.get(path);
    const own: N =
      fn && !fn(config, resolved.asker)
        ? { ...node, enableIf: node.enableIf ? { all: [node.enableIf, NEVER] } : NEVER }
        : node;
    if (isPrefLeaf(own)) return own;
    let children: PrefGroup['children'] | undefined;
    for (const [key, child] of Object.entries(own.children)) {
      const next = fold(child, path === '' ? key : `${path}.${key}`);
      if (next === child) continue;
      children ??= { ...own.children };
      setOwn(children, key, next);
    }
    return children ? { ...own, children } : own;
  };
  return fold(root, '');
}
