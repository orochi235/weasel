import {
  isPrefLeaf,
  type PrefAlias,
  type PrefCondition,
  type PrefConditionJudge,
  type PrefGroup,
  type PrefLeaf,
  prefAliasTarget,
  prefLeafAt,
  prefStatusAt,
} from '@weasel-js/prefs';
import { setOwn } from './path';
import type { ResolvedConfig } from './types';

/** A condition that never holds. */
export const NEVER: PrefCondition = { any: [] };

/**
 * `resolved.group` with each `enableIf` function that fails folded into its node's condition, so a walk of the data
 * conditions answers both. It is folded beside the node's own condition, so a leaf that condition reads stays live as
 * the group's switch. A node its `showIf` hides is left as it is, with no function under it asked: such a function may
 * read config only a shown node's switch puts there. An alias whose target is hidden is hidden so. With `along`, only the functions on the way to those paths are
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
  const shownByFunctions = (path: string): boolean => {
    const steps = path.split('.');
    for (let i = 1; i <= steps.length; i += 1)
      if (!(resolved.showIf.get(steps.slice(0, i).join('.'))?.(config, resolved.asker) ?? true))
        return false;
    return true;
  };
  // An alias is drawn only where the leaf it shows is, so a target its conditions hide hides the alias too.
  const targetShown = (alias: PrefAlias): boolean => {
    const of = resolved.over ?? resolved.group;
    const target = prefAliasTarget(alias, (at) => prefLeafAt(of, at));
    if (target === undefined) return true;
    if (!prefStatusAt(of, target.path, holds).shown) return false;
    return resolved.over !== undefined || shownByFunctions(target.path);
  };
  const shown = (node: PrefLeaf | PrefGroup, path: string): boolean =>
    (node.showIf === undefined || holds(node.showIf, 'showIf')) &&
    (resolved.showIf.get(path)?.(config, resolved.asker) ?? true) &&
    !(isPrefLeaf(node) && node.kind === 'alias' && !targetShown(node as PrefAlias));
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
