/**
 * What a run named by its params is asked before it goes ahead: where an action's `eligible` and `enabled` rules are
 * read, with its tunings' params under the run's own. `trigger`, `begin`, `preview`, and the chrome that grays out an
 * action all ask here, so a button and its press agree.
 */
import type { Action } from './action';
import { checkEnabled, type ActionEnabledResult } from './actionEnabled';
import type { ActionDeps } from './invoker';
import type { ImmediateParams } from '../dispatcher/inputFacts';
import { invokedParams } from './tuning';

/** Whether `a`'s `enabled` allows a run handed `params`, and why not, asked at the point and in the view the run would
 *  take from them and `a`'s tunings, as the dispatcher asks it. */
export function enabledFor(
  a: Action, deps: ActionDeps | undefined, params: Readonly<Record<string, unknown>> | undefined,
): ActionEnabledResult {
  const { enabled } = a;
  if (!enabled) return { enabled: true };
  // Resolved inside the gate, where a tuning's thunk that throws reads as disabled.
  const asked: Action['enabled'] = () => {
    const { world, viewId } = invokedParams(a, params) as ImmediateParams;
    return enabled(deps, world, undefined, params, viewId);
  };
  return checkEnabled({ ...a, enabled: asked }, deps);
}

/** The view to ask `a`'s `eligible` rule about for a run handed `params`: the one they or `a`'s tunings name, if any.
 *  A tuning's thunk that throws names none, and is left for `enabled` or the run to report. */
export function eligibleViewFor(a: Action, params: Readonly<Record<string, unknown>> | undefined): string | null | undefined {
  if (!a.eligible) return undefined;
  try {
    return (invokedParams(a, params) as ImmediateParams).viewId;
  } catch {
    return undefined;
  }
}
