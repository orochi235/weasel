import {
  checkEnabled, createActionDeps, type ActionDeps, type ActionEnabledResult, type ActionItem, type DepRegistry, type ImmediateParams,
} from '@weasel-js/routing';

/** The deps `item`'s action is asked and run with, as the registry's `trigger` builds them: empty with no dep registry. */
export function itemDepsFor(item: ActionItem, depReg: DepRegistry | null): ActionDeps {
  return depReg ? createActionDeps(item.action, depReg) : {};
}

/** Whether `item` can run, asked as the registry's `trigger` asks it: at the world point and in the view its params
 *  carry, if any. */
export function itemEnabledFor(item: ActionItem, deps: ActionDeps): ActionEnabledResult {
  const given = item.params as ImmediateParams | undefined;
  return checkEnabled(item.action, deps, given?.world, item.params, given?.viewId);
}
