/**
 * What an `ActionsNode` hands the last-operation keeper, and the gates its registry runs an action through:
 * the deps an action is invoked with and whether its `enabled` allows a run with given params.
 */
import type { History } from '@weasel-js/history';
import type { Action } from './action';
import { checkEnabled, checkEnabledCarrying } from './actionEnabled';
import { createActionDeps } from './buildDeps';
import type { DepName, DepRegistry } from './depRegistry';
import type { ActionDeps } from './invoker';
import type { ImmediateParams } from '../dispatcher/inputFacts';
import { viewOf } from './runParams';
import { eligibleNow } from '../dispatcher/ranking';
import type { GestureWhere, LastOperationHost } from './lastOperation';
import { bindKeeps, invokedParams, keepParams, tunedParams, type ActionTuning } from './tuning';

/** The deps an action is invoked with: its declared `requires`, as the dispatcher builds them. */
export function depsFor(a: Action, r: DepRegistry | null): ActionDeps {
  return r ? createActionDeps(a, r) : {};
}

/** Whether `a`'s `enabled` allows a run handed `params`, asked at the point and in the view the run would take from
 *  them and `a`'s tunings, as the dispatcher asks it. */
export function enabledFor(a: Action, deps: ActionDeps, params: Record<string, unknown> | undefined): boolean {
  const { enabled } = a;
  if (!enabled) return true;
  // Resolved inside the gate, where a tuning's thunk that throws reads as disabled.
  const asked: Action['enabled'] = () => {
    const { world, viewId } = invokedParams(a, params) as ImmediateParams;
    return enabled(deps, world, undefined, params, viewId);
  };
  return checkEnabled({ ...a, enabled: asked }, deps).enabled;
}

/** What a scope answers the last operation from: the deps and the descriptor for an id where its reads start, and
 *  the tunings an action it ran was tuned with. */
export interface OperationScope {
  deps(): DepRegistry | null;
  resolve(id: string): Action | undefined;
  registrant(id: string): Action | undefined;
  tuningsOf(id: string): ActionTuning[];
}

/** How the last operation reads and reruns what ran in `scope`. */
export function createScopeOperationHost(scope: OperationScope): LastOperationHost {
  const admits = (id: string, params: Record<string, unknown>, where?: GestureWhere): boolean => {
    const a = scope.resolve(id);
    if (!a?.invoker) return false;
    const r = scope.deps();
    if (!eligibleNow(a, r?.get('ruleCtx'), where ? where.viewId : viewOf(params))) return false;
    if (!where) return enabledFor(a, depsFor(a, r), params);
    return checkEnabledCarrying(a, depsFor(a, r), where.at, where.carried, params, where.viewId).enabled;
  };
  return {
    history: () => (scope.deps()?.get('history' as DepName) as History | undefined) ?? null,
    takeSelection: () => scope.deps()?.get('selectionSnapshot')?.take() ?? null,
    paramsOf: (id, given) => tunedParams(scope.tuningsOf(id), given),
    admits,
    registered: (id) => scope.registrant(id),
    rerun: (id, params) => {
      const a = scope.resolve(id);
      if (a?.invoker?.timing !== 'immediate' || !admits(id, params)) return false;
      return a.invoker.run(depsFor(a, scope.deps()), params) !== 'pass';
    },
    keep: (id, params) => keepParams(scope.tuningsOf(id), params),
    bindKeep: (id) => bindKeeps(scope.tuningsOf(id)),
  };
}
