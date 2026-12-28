/**
 * Evaluation of `Action.enabled` and `Action.active` under the contract their
 * JSDoc states: a throw reads as disabled or off, with a dev warning, at the
 * dispatcher's gate and everywhere else; the palette's reads are also held to
 * 4ms in dev.
 */
import type { ActionDeps } from './invoker';
import { ActionDisabledReason, type Action, type ActionUnavailable, type Carried } from './action';
import { createWarnOnce, isDev } from '@weasel-js/registry';

/**
 * Result of evaluating an Action's `enabled` predicate.
 */
export interface ActionEnabledResult {
  enabled: boolean;
  reason?: ActionUnavailable;
}

/** Each keeps the last ids it warned of, so a session minting action ids cannot grow it without bound. */
const warnSlow = createWarnOnce();
const threwWarned = { enabled: createWarnOnce(), active: createWarnOnce(), settings: createWarnOnce() };
const ENABLED_BUDGET_MS = 4;

const THREW_READ = {
  enabled: { call: 'enabled()', doc: 'Action.enabled' },
  active: { call: 'active()', doc: 'Action.active' },
  settings: { call: 'settings.read()', doc: 'ActionSettings.read' },
} as const;

/** In dev, warns once per action that its `enabled` or `active` predicate, or its settings' `read`, threw,
 *  and what it then reads as. */
export function warnThrew(which: keyof typeof threwWarned, action: Action, e: unknown, readsAs: string): void {
  const { call, doc } = THREW_READ[which];
  threwWarned[which](
    `weasel actions: ${call} for action "${action.id}" threw; treating as ${readsAs}. ` +
    `It must not throw — see ${doc} JSDoc.`,
    action.id,
    e,
  );
}

type EnabledArgs = Parameters<NonNullable<Action['enabled']>>;

/**
 * Call `action.enabled` with the caller’s arguments, or return the disabled reason a
 * throw reads as, warned of once per action in dev. The dispatcher's gate and {@link checkEnabled} both
 * read the predicate through this.
 */
export function gateEnabled(action: Action, args: () => EnabledArgs): true | ActionUnavailable {
  try {
    return action.enabled ? action.enabled(...args()) : true;
  } catch (e) {
    warnThrew('enabled', action, e, 'disabled');
    return ActionDisabledReason.PredicateThrew;
  }
}

/**
 * Safely evaluate an action's `enabled` predicate for the entry `params`
 * names, at `at` in view `viewId` where the caller knows them. Returns `{enabled: true}` when no predicate is supplied. Catches
 * throws and treats them as disabled with reason `ActionDisabledReason.PredicateThrew` (`'predicate-threw'`). In
 * dev mode, warns once per action id when a single call exceeds 4ms (single
 * frame at 240fps — generous; real predicates should be sub-millisecond).
 */
export function checkEnabled(
  action: Action,
  deps?: ActionDeps,
  at?: { x: number; y: number },
  params?: Readonly<Record<string, unknown>>,
  viewId?: string | null,
): ActionEnabledResult {
  return checkEnabledCarrying(action, deps, at, undefined, params, viewId);
}

/** {@link checkEnabled} for an input that carried `carried`, as the dispatcher's gate asks. */
export function checkEnabledCarrying(
  action: Action,
  deps: ActionDeps | undefined,
  at: { x: number; y: number } | undefined,
  carried: Carried | undefined,
  params?: Readonly<Record<string, unknown>>,
  viewId?: string | null,
): ActionEnabledResult {
  return checkEnabledWith(action, () => [deps, at, carried, params, viewId]);
}

export function checkEnabledWith(action: Action, args: () => EnabledArgs): ActionEnabledResult {
  if (!action.enabled) return { enabled: true };
  const dev = isDev();
  const now = (typeof performance !== 'undefined' && typeof performance.now === 'function')
    ? () => performance.now()
    : () => Date.now();
  const start = dev ? now() : 0;
  const result = gateEnabled(action, args);
  if (dev) {
    const elapsed = now() - start;
    if (elapsed > ENABLED_BUDGET_MS) {
      warnSlow(
        `weasel actions: enabled() for action "${action.id}" took ${elapsed.toFixed(2)}ms ` +
        `(budget ${ENABLED_BUDGET_MS}ms). The predicate must be pure and fast — see Action.enabled JSDoc.`,
        action.id,
      );
    }
  }
  if (result === true) return { enabled: true };
  return { enabled: false, reason: result };
}

/**
 * Safely evaluate an action's `active` predicate, for the entry `params`
 * names. `undefined` for an action with no pressed state; a predicate that
 * throws reads as not active, with the dev warning `enabled` gets.
 */
export function checkActive(
  action: Action,
  deps?: ActionDeps,
  params?: Readonly<Record<string, unknown>>,
): boolean | undefined {
  if (!action.active) return undefined;
  try {
    return action.active(deps, params) === true;
  } catch (e) {
    warnThrew('active', action, e, 'not active');
    return false;
  }
}
