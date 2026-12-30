import { useCallback, useLayoutEffect, useReducer, useSyncExternalStore } from 'react';
import { checkActive, type ActionItem } from '@weasel-js/routing';
import { actionScopeOf, useActionsRegistry, useOptionalDepRegistry } from '@weasel-js/routing/react';
import { itemDepsFor, itemEligibleFor, itemEnabledFor, subscribeItemDeps } from './itemEnabled';

/** What chrome shows of one action: whether it can run, and whether it is on. */
export interface ActionState {
  disabled: boolean;
  active: boolean | undefined;
  /** Why it cannot run, when it says — an `ActionDisabledReason`. */
  disabledReason?: string;
  /** Set when it cannot run because its declared eligibility rejects the scope it would run in, rather than because
   *  its `enabled` predicate said no: the same scope the verdict was reached in, so a reader needs to ask nothing
   *  again to say which. */
  ineligible?: true;
}

/**
 * The live {@link ActionState} of each item, in order: what a button, menu row
 * or toolbar built on its own needs to gray out an action and say why. Items
 * come from `actionItems` (`@weasel-js/core`), and each is asked with its own
 * params, so every variant of a parametric action has a state of its own.
 *
 * Each is asked where the actions registry in scope runs it, its active scope, else through the nearest dep
 * registry, when there is one. An action's deps are thunks nothing can watch, so this re-reads when the active scope's
 * dep registry says a source changed or another scope turns active, and once more after a commit
 * whose render read a dep that the same commit then published. A change that touches no item's state costs no render.
 */
export function useActionStates(items: readonly ActionItem[]): ActionState[] {
  const depReg = useOptionalDepRegistry();
  const registry = useActionsRegistry();
  const scope = actionScopeOf(registry);
  const read = (item: ActionItem): ActionState => {
    const deps = itemDepsFor(item, scope, depReg);
    const active = checkActive(item.action, deps, item.params);
    if (!itemEligibleFor(item, scope, depReg)) return { disabled: true, active, ineligible: true };
    const { enabled, reason } = itemEnabledFor(item, deps);
    return { disabled: !enabled, active, ...(reason !== undefined ? { disabledReason: reason } : {}) };
  };
  return useLiveActionStates(items, read);
}

/** Follow the active scope and reread after effects have published this commit's deps. */
export function useLiveActionStates<State>(items: readonly ActionItem[], read: (item: ActionItem) => State, watch = true): State[] {
  const depReg = useOptionalDepRegistry();
  const registry = useActionsRegistry();
  const scope = actionScopeOf(registry);
  const snapshot = (): string => watch ? JSON.stringify(items.map(read)) : '';
  const subscribe = useCallback(
    (listener: () => void) => watch ? subscribeItemDeps(scope, depReg, registry, listener) : () => {},
    [watch, scope, depReg, registry],
  );
  useSyncExternalStore(subscribe, snapshot, snapshot);

  const shown = items.map(read);
  const [, recheck] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    if (watch && snapshot() !== JSON.stringify(shown)) recheck();
  });
  return shown;
}
