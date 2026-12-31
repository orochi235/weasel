/**
 * What an `ActionsNode` hands the last-operation keeper, and the deps its registry
 * invokes an action with.
 */
import type { History } from '@weasel-js/history';
import type { Action } from './action';
import { checkEnabledCarrying } from './actionEnabled';
import { createActionDeps } from './buildDeps';
import type { DepName, DepRegistry } from './depRegistry';
import type { ActionDeps } from './invoker';
import { eligibleViewFor, enabledFor } from './runGates';
import { eligibleNow } from '../dispatcher/routes/ranking';
import type { InvocationOrigin } from './pressScope';
import type { GestureWhere, LastOperationHost } from './lastOperation';
import { bindKeeps, keepParams, tunedParams, withResolvedParams, type ActionTuning } from './tuning';

/** The deps an action is invoked with: its declared `requires`, as the dispatcher builds them. */
export function depsFor(a: Action, r: DepRegistry | null): ActionDeps {
  return r ? createActionDeps(a, r) : {};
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
  const admits = (a: Action | undefined, params: Record<string, unknown>, where?: GestureWhere): boolean => {
    if (!a?.invoker) return false;
    const r = scope.deps();
    const rule = where?.scope ? () => where.scope?.ruleCtx() : r?.get('ruleCtx');
    if (!eligibleNow(a, rule, where ? where.viewId : eligibleViewFor(a, params))) return false;
    if (!where) return enabledFor(a, depsFor(a, r), params).enabled;
    return checkEnabledCarrying(a, where.scope?.depsOf(a) ?? depsFor(a, r), where.at, where.carried, params, where.viewId).enabled;
  };
  const dep = <K extends DepName>(name: K, origin: InvocationOrigin | undefined) => {
    const view = origin?.scope;
    return view?.dep ? view.dep(name) : scope.deps()?.get(name);
  };
  return {
    history: (origin) => (dep('history' as DepName, origin) as History | undefined) ?? null,
    takeSelection: (origin) => dep('selectionSnapshot', origin)?.take() ?? null,
    paramsOf: (id, given) => tunedParams(scope.tuningsOf(id), given),
    admits: (id, params, where) => {
      const action = scope.resolve(id);
      return action !== undefined && withResolvedParams(action, params, (resolved) => admits(action, resolved, where));
    },
    registered: (id) => scope.registrant(id),
    rerun: (id, params, origin) => {
      const a = scope.resolve(id);
      const invoker = a?.invoker;
      if (!a || invoker?.timing !== 'immediate') return false;
      return withResolvedParams(a, params, (resolved) => admits(a, resolved, origin)
        && invoker.run(origin?.scope?.depsOf(a) ?? depsFor(a, scope.deps()), resolved) !== 'pass');
    },
    keep: (id, params, tunings) => keepParams(tunings ?? scope.tuningsOf(id), params),
    bindKeep: (id, tunings) => bindKeeps(tunings ?? scope.tuningsOf(id)),
  };
}
