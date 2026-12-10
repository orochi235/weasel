import {
  checkEnabled, createActionDeps, eligibleNow, type ActionDeps, type ActionEnabledResult, type ActionItem, type DepRegistry,
  type ImmediateParams,
} from '@weasel-js/routing';
import type { ActionScope } from '@weasel-js/routing/react';

/** The deps `item`'s action is asked and run with, as the registry's `trigger` builds them: from `scope`, its active
 *  scope, when it has one, else from `depReg`, and empty with neither. */
export function itemDepsFor(item: ActionItem, scope: ActionScope | null, depReg: DepRegistry | null): ActionDeps {
  if (scope) return scope.depsOf(item.action);
  return depReg ? createActionDeps(item.action, depReg) : {};
}

/** Whether `item`'s `eligible` rule lets it run now, read where {@link itemDepsFor} reads its deps. */
export function itemEligibleFor(item: ActionItem, scope: ActionScope | null, depReg: DepRegistry | null): boolean {
  return scope ? scope.eligibleNow(item.action) : eligibleNow(item.action, depReg?.get('ruleCtx'));
}

/** Whether `item` can run, asked as the registry's `trigger` asks it: at the world point and in the view its params
 *  carry, if any. */
export function itemEnabledFor(item: ActionItem, deps: ActionDeps): ActionEnabledResult {
  const given = item.params as ImmediateParams | undefined;
  return checkEnabled(item.action, deps, given?.world, item.params, given?.viewId);
}
