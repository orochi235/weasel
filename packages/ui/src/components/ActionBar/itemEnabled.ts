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

/** The active scope's admission, with the same eligibility and enabled reads for a standalone registry. */
export function itemRunState(
  item: ActionItem, scope: ActionScope | null, depReg: DepRegistry | null, deps?: ActionDeps,
): ActionEnabledResult & { ineligible?: true } {
  if (scope?.runState) return scope.runState(item.action, item.params);
  const viewId = eligibleViewFor(item.action, item.params);
  const eligible = scope ? scope.eligibleNow(item.action, viewId) : eligibleNow(item.action, depReg?.get('ruleCtx'), viewId);
  if (!eligible) return { enabled: false, ineligible: true };
  return enabledFor(item.action, deps ?? itemDepsFor(item, scope, depReg), item.params);
}
