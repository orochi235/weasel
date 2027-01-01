/**
 * What a run named by its params is asked before it goes ahead: where an action's `eligible` and `enabled` rules are
 * read, with its tunings' params under the run's own. `trigger`, `begin`, `preview`, and the chrome that grays out an
 * action all ask here, so a button and its press agree.
 */
import type { Action } from './action';
import { checkEnabledWith, type ActionEnabledResult } from './actionEnabled';
import type { ActionDeps } from './invoker';
import type { ImmediateParams } from '../dispatcher/surface/inputFacts';
import { actionTunings, invokedParams, withInvocationSnapshot } from './tuning';

/** Whether `a`'s `enabled` allows a run handed `params`, and why not, asked at the point and in the view the run would
 *  take from them and `a`'s tunings, as the dispatcher asks it. */
export function enabledFor(
  a: Action, deps: ActionDeps | undefined, params: Readonly<Record<string, unknown>> | undefined,
): ActionEnabledResult {
  if (!a.enabled) return { enabled: true };
  try {
    return withRunParams(a, params, (resolved) => {
      const { world, viewId } = (resolved ?? {}) as ImmediateParams;
      return checkEnabledWith(a, () => [deps, world, undefined, resolved, viewId]);
    });
  } catch (err) {
    return checkEnabledWith(a, () => { throw err; });
  }
}

/** Resolve the tuning layers once for a registry admission and its invocation. */
export function withRunParams<T>(
  action: Action, given: Record<string, unknown> | undefined, run: (params: Record<string, unknown> | undefined) => T,
): T {
  if (given === undefined && !actionTunings(action).some((t) => t.params)) return run(undefined);
  return withInvocationSnapshot(action, given ?? {}, run);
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
