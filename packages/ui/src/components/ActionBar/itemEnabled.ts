import {
  createActionDeps, eligibleNow, eligibleViewFor, enabledFor, type ActionDeps, type ActionEnabledResult, type ActionItem,
  type DepRegistry,
} from '@weasel-js/routing';
import type { ActionsRegistry } from '@weasel-js/routing';
import type { ActionScope } from '@weasel-js/routing/react';

/** The deps `item`'s action is asked and run with, as the registry's `trigger` builds them: from `scope`, its active
 *  scope, when it has one, else from `depReg`, and empty with neither. */
export function itemDepsFor(item: ActionItem, scope: ActionScope | null, depReg: DepRegistry | null): ActionDeps {
  if (scope) return scope.depsOf(item.action);
  return depReg ? createActionDeps(item.action, depReg) : {};
}

/** Hears everything that can change what {@link itemDepsFor} reads: the active scope's deps, following it as another
 *  scope turns active, where `scope` can tell; else the dep registry's notices and the actions registry's changes.
 *  Returns the unsubscribe. */
export function subscribeItemDeps(
  scope: ActionScope | null, depReg: DepRegistry | null, registry: ActionsRegistry | null, listener: () => void,
): () => void {
  if (scope?.subscribe) return scope.subscribe(listener);
  const offDeps = depReg?.subscribe?.(listener);
  const offActions = registry?.subscribe(listener);
  return () => {
    offDeps?.();
    offActions?.();
  };
}

/** Whether `item`'s `eligible` rule lets it run now, asked as the registry's `trigger` asks it: in the view its params
 *  or its action's tunings name, if any, read where {@link itemDepsFor} reads its deps. */
export function itemEligibleFor(item: ActionItem, scope: ActionScope | null, depReg: DepRegistry | null): boolean {
  const viewId = eligibleViewFor(item.action, item.params);
  return scope ? scope.eligibleNow(item.action, viewId) : eligibleNow(item.action, depReg?.get('ruleCtx'), viewId);
}

/** Whether `item` can run, asked as the registry's `trigger` asks it: at the world point and in the view its params or
 *  its action's tunings carry, if any. */
export function itemEnabledFor(item: ActionItem, deps: ActionDeps): ActionEnabledResult {
  return enabledFor(item.action, deps, item.params);
}
