/**
 * How the dispatcher orders one input's candidates: the view a binding names,
 * its scope tier, its specificity, then whether its action is gated by a rule
 * that holds. Dispatch, prediction, and the trace record all rank through here.
 */
import type { GestureSpec } from '@weasel-js/gestures';
import type { Action } from '../../actions/action';
import type { GestureBinding } from '../../actions/binding';
import { describeRule, evaluate, type Condition, type Rule, type RuleCtx } from '../../../eligibility';
import type { DispatcherContext, KeyReach } from '../contract/dispatcherApi';
import type { PlacedBy, SpecificityPart, WalkStep } from '../records/dispatchRecord';
import { specificity, type MatchResult } from './matcher';

/** Whether `binding` is live for input routed to `view`. */
export function liveInView(binding: GestureBinding, view: string | null): boolean {
  const views = binding.opts?.views;
  return views === undefined || views.includes(view);
}

/** Whether `binding` is live for a key that reached `reach`. See
 *  `BindingOptions.over` and `BindingOptions.inFields`. */
export function liveForKeys(binding: GestureBinding, reach: KeyReach | undefined): boolean {
  if (reach === undefined) return true;
  if (reach.field && binding.opts?.inFields !== true) return false;
  return binding.opts?.over ? reach.over : reach.held;
}

/** Stable partition: matches whose binding names `view` first. See
 *  `BindingOptions.views` for why naming the view outranks the scope tier. */
export function namesView(binding: GestureBinding, view: string | null): boolean {
  return binding.opts?.views?.includes(view) ?? false;
}

export function preferViewScoped<M extends { binding: GestureBinding }>(
  matches: readonly M[],
  view: string | null,
): M[] {
  const named: M[] = [];
  const rest: M[] = [];
  for (const m of matches) {
    (namesView(m.binding, view) ? named : rest).push(m);
  }
  return named.length === 0 ? [...matches] : [...named, ...rest];
}

/** The routed view's rule context, carrying the view id. */
export function ruleCtxOf(ctx: DispatcherContext): RuleCtx | undefined {
  return inView(ctx.getRuleCtx?.(), ctx.viewId ?? null);
}

/**
 * Normalize an `Action.eligible` value to a raw `Rule`. Conditions are
 * callable functions carrying `.rule`; raw Rules are returned as-is.
 */
function eligibleToRule(eligible: Rule | Condition): Rule {
  return typeof eligible === 'function' ? (eligible as Condition).rule : eligible;
}

/** Does `action`'s declared eligibility rule pass against `ruleCtx`?
 *  An action with no `eligible` rule is always eligible. */
export function isEligible(action: Action, ruleCtx: RuleCtx): boolean {
  if (!action.eligible) return true;
  return evaluate(eligibleToRule(action.eligible), ruleCtx);
}

/** Whether `action` may run under what a `ruleCtx` dep answers now. With no
 *  dep, or one answering `undefined`, every action may, as the dispatcher
 *  reads a missing rule context. `viewId`, where given, is the view the rule
 *  is asked about, in place of any the dep names. */
export function eligibleNow(
  action: Action, ruleCtx: (() => RuleCtx | undefined) | undefined, viewId?: string | null,
): boolean {
  const r = inView(ruleCtx?.(), viewId);
  return r === undefined || isEligible(action, r);
}

/** `ctx` asked about the view `viewId`, or as published where none is given. */
export function inView(ctx: RuleCtx | undefined, viewId: string | null | undefined): RuleCtx | undefined {
  return ctx === undefined || viewId === undefined ? ctx : { ...ctx, viewId };
}

/** Render an `eligible` rule for display. `evaluate()` returns a bare
 *  boolean, so there is no reason string to carry — the rule itself is the
 *  most informative thing available. */
export function describeEligible(eligible: NonNullable<Action['eligible']>): string {
  return describeRule(eligibleToRule(eligible));
}

/**
 * Filter `matches` to only those whose backing action has no `eligible`
 * rule, or whose rule evaluates true against `ruleCtx`. Exported for
 * unit testing.
 *
 * @internal
 */
export function filterEligible<M extends { binding: { actionId: string } }>(
  matches: readonly M[],
  actionLookup: (id: string) => Action | undefined,
  ruleCtx: RuleCtx,
): M[] {
  return matches.filter((m) => {
    const action = actionLookup(m.binding.actionId);
    if (!action) return true;
    return isEligible(action, ruleCtx);
  });
}

/**
 * Among matches tied on scope and specificity, put those whose action is
 * gated by an `eligible` rule that holds now ahead of those with no rule: a
 * binding that applies only in the current context — Escape while editing a
 * path — outranks one that applies everywhere. Otherwise stable.
 *
 * @internal
 */
export function preferContextual<M extends { binding: GestureBinding; scope: string }>(
  matches: readonly M[],
  actionLookup: (id: string) => Action | undefined,
  /** Whether a gated action's rule holds; skip re-asking where the matches
   *  were already filtered by it. */
  holds: (action: Action) => boolean,
  /** The routed view: a binding naming it is never tied with one that does not. */
  view: string | null,
  /** Whether `mod` is Cmd, for reading specificity as the matcher ranked it. */
  apple: boolean,
): M[] {
  const out: M[] = [];
  let run: M[] = [];
  const flush = (): void => {
    const gated = run.filter((m) => {
      const action = actionLookup(m.binding.actionId);
      return action?.eligible !== undefined && holds(action);
    });
    out.push(...gated, ...run.filter((m) => !gated.includes(m)));
    run = [];
  };
  for (const m of matches) {
    const head = run[0];
    if (
      head
      && (head.scope !== m.scope
        || namesView(head.binding, view) !== namesView(m.binding, view)
        || !sameSpecificity(head.binding.spec, m.binding.spec, apple))
    ) flush();
    run.push(m);
  }
  flush();
  return out;
}

const SPECIFICITY_PARTS: readonly SpecificityPart[] = ['target', 'mods', 'phase', 'exact'];

/** The ranking step that put `cur` directly below `prev`. `contextual` says
 *  `prev` is gated by a rule that holds and `cur` is not — the only thing the
 *  step after specificity looks at. */
export function placedBy(
  prev: MatchResult,
  cur: MatchResult,
  view: string | null,
  contextual: boolean,
  apple: boolean,
): PlacedBy {
  if (namesView(prev.binding, view) !== namesView(cur.binding, view)) return { step: 'view' };
  if (prev.scope !== cur.scope) return { step: 'tier' };
  const sp = specificity(prev.binding.spec, apple);
  const sc = specificity(cur.binding.spec, apple);
  const i = sp.findIndex((v, k) => v !== sc[k]);
  if (i >= 0) return { step: 'specificity', part: SPECIFICITY_PARTS[i]! };
  return contextual ? { step: 'context' } : { step: 'order' };
}

function sameSpecificity(a: GestureSpec, b: GestureSpec, apple: boolean): boolean {
  const sa = specificity(a, apple);
  const sb = specificity(b, apple);
  return sa.every((v, i) => v === sb[i]);
}

/** One input's candidates, matched, filtered and ranked, before any is asked. */
export interface Ranking {
  /** Every match the claim admitted, best first — ineligible ones
   *  included, in the place they would hold. */
  ordered: MatchResult[];
  /** Matches an exclusive claim barred; collected only when recording. */
  barred: MatchResult[];
  /** Every match, admitted or barred, in matcher order: before `ordered`'s view and context preferences. */
  matched: MatchResult[];
  /** Whether an exclusive claim applied. */
  exclusive: boolean;
  claimOwner?: string;
  /** What the claim barred, ranked as if there were no claim: where the input goes once the claim's own binding has
   *  passed it. Reads the bindings this ranking was made from. */
  unclaimed(): Ranking;
  /** Whether an exclusive claim left no binding to receive the input in this pass (`MatchOutcome.deadClaim`). */
  deadClaim: boolean;
  actionMap: Map<string, Action>;
  ruleCtx: RuleCtx | undefined;
  /** Whether `mod` was Cmd when this ranking was made. */
  apple: boolean;
  /** Whether a match survives the eligibility filter. */
  eligible(m: MatchResult): boolean;
}

/** Whether `walked`, a walk of `r`, passed an exclusive claim on: an immediate action the claim admitted ran and
 *  answered `'pass'`. A refusing `enabled` and an ongoing action's empty handle leave the claim standing. */
export function passedClaim(r: Ranking, walked: Walked): boolean {
  return r.exclusive && walked.steps.some(({ match, step }) => step.kind === 'empty-handle'
    && r.actionMap.get(match.binding.actionId)?.invoker?.timing === 'immediate');
}

/** One candidate a walk came to and what it did with it. */
export interface WalkedStep {
  match: MatchResult;
  step: WalkStep;
  /** For a `'duplicate'`, the step it repeats: this walk's, or an earlier pass's. */
  of?: WalkedStep;
}

export interface Walked {
  /** Survivors of both filters, best first, each with what the walk did. */
  steps: WalkedStep[];
  /** Why the walk ended: a candidate fired (or would), or every candidate was exhausted, as a broadcast input's always
   *  are. */
  stop: 'fired' | 'exhausted';
  /** The candidate that fired, or would: the first, where a broadcast input fires several. */
  winner: { match: MatchResult; action: Action; params: Record<string, unknown> | undefined } | null;
}
