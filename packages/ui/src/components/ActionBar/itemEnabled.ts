import { checkEnabled, type ActionDeps, type ActionEnabledResult, type ActionItem, type ImmediateParams } from '@weasel-js/routing';

/** Whether `item` can run, asked as the registry's `trigger` asks it: at the world point its params carry, if any. */
export function itemEnabledFor(item: ActionItem, deps: ActionDeps | undefined): ActionEnabledResult {
  return checkEnabled(item.action, deps, (item.params as ImmediateParams | undefined)?.world, item.params);
}
