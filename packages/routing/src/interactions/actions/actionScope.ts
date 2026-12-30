import type { ActionEnabledResult } from './actionEnabled';
import type { Action } from './action';
import { actionsNodeOf } from './ActionsProvider';
import type { ActionDeps } from './invoker';
import type { ActionsRegistry } from './registry';

/** Where a registry runs an action from: its active scope, which `trigger` and `begin` ask and run it in. */
export interface ActionScope {
  /** The deps `a` is asked and run with there. */
  depsOf(a: Action): ActionDeps;
  /** Whether `a`'s `eligible` rule lets it run there now, read through that scope's `ruleCtx` dep and asked about the
   *  view `viewId`, where given: the one a run would take, from `eligibleViewFor`. */
  eligibleNow(a: Action, viewId?: string | null): boolean;
  /** Whether the action can run now with these params, including dispatcher availability for ongoing actions. */
  runState?(a: Action, params?: Readonly<Record<string, unknown>>): ActionEnabledResult & { ineligible?: true };
  /** Which scope that is now, to compare by identity: another object once another scope turns active. */
  target(): object;
  /** Hear that what {@link ActionScope.depsOf} answers may have changed: the active scope's dep registry said so, or
   *  another scope turned active, which then hands the reads to its registry. Returns the unsubscribe. A scope whose
   *  deps never change may leave it out. */
  subscribe?(listener: () => void): () => void;
}

/** The scope `registry` runs an action from, so chrome listing its actions asks each one as `trigger` would: `null`
 *  for a registry that is not one of the kit's. */
export function actionScopeOf(registry: ActionsRegistry | null): ActionScope | null {
  return actionsNodeOf(registry);
}
