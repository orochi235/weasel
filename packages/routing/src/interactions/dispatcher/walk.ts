/**
 * The walk: one computation behind dispatch, prediction, and the record.
 * `rank` orders an input's candidates; `walk` asks each in turn, and either
 * runs the first that passes or names it as the predicted winner.
 */
import type { Action, ActionSource } from '../actions/action';
import { offhandAllowed, TOOL_OFFHAND_ID } from '../actions/toolOffhand';
import { gateEnabled } from '../actions/actionEnabled';
import { actionBindings, bindingOptionsOf, type GestureBinding } from '../actions/binding';
import { NO_OVERRIDES } from '../actions/bindingOverrides';
import { createActionDeps } from '../actions/buildDeps';
import { resolveParams, sameParams } from '../actions/bindingOpts';
import { withBindingRoleMods } from '../actions/modifierRoles';
import type { ActionDeps } from '../actions/invoker';
import { assembleEntries, scopeBindings } from '../../contributions/assemble';
import type { DispatcherContext, ResolvedCandidate } from './dispatcherApi';
import type { WalkStep } from './dispatchRecord';
import { createFirstSeen } from './firstSeen';
import { carriedBy, gatePointOf } from './inputFacts';
import { invokerFit } from './invokerFit';
import type { BindingScope, InputEvent, MatchResult, ScopedBinding } from './matcher';
import { affordanceOwnerOf, matchSortedWithBarred, specificity } from './matcher';
import {
  describeEligible, isEligible, liveForKeys, liveInView, preferContextual, preferViewScoped, ruleCtxOf,
  type Ranking, type Walked,
} from './ranking';

/** What running a candidate came to: `'fired'` ends the walk, `'empty-handle'`
 *  falls through to the next candidate. */
export type AttemptResult = 'fired' | 'empty-handle';
/** `params` are the binding's, as resolved for the gate that passed: an immediate action runs with exactly those. */
export type Attempt = (
  match: MatchResult, action: Action, deps: ActionDeps, params: Record<string, unknown> | undefined,
) => AttemptResult;

/** Every registered entry's bindings, tiered by what the entry declares about
 *  its own eligibility, then the actions registry's. Given the input being
 *  routed, a `claimed` entry's bindings are there only when it hit one of the
 *  entry's affordances. */
function assembleScopedBindings(ctx: DispatcherContext, event?: InputEvent): ScopedBinding[] {
  // `allowedCapabilities` is absent for a consumer with no mode system, who
  // supplies no `getRuleCtx`, and then every entry is permitted.
  const allowedCapabilities = ctx.getRuleCtx?.()?.allowedCapabilities;
  const openKeymap = ctx.keymapPass === 'none' ? null : ctx.keymaps?.innermost()?.id ?? null;
  const { ordered, state } = assembleEntries(ctx.entriesById.values(), {
    focusedId: ctx.activeToolId,
    hotkeyStack: ctx.hotkeyStack,
    ...(allowedCapabilities ? { allowedCapabilities } : {}),
    ...(openKeymap !== null ? { openKeymap } : {}),
    ...(event ? { inputOwner: affordanceOwnerOf(event) } : {}),
  });
  const view = ctx.viewId ?? null;
  const live = (b: GestureBinding): boolean => liveInView(b, view) && liveForKeys(b, ctx.keyReach);
  const overrides = ctx.bindingOverrides?.() ?? NO_OVERRIDES;
  const result: ScopedBinding[] = scopeBindings(ordered, state, overrides)
    .filter((sb) => live(sb.binding));
  const actions = ctx.actions.list();
  if (ctx.keymapPass === 'only') return withRoles(result.filter((sb) => sb.ownerId === openKeymap), actions, ctx.apple);

  // Actions have no owning tool — `'&'`-channel phase atoms on their
  // bindings won't match.
  for (const action of actions) {
    const targetScope: BindingScope = action.scope === 'hotkey' ? 'hotkey' : 'ambient';
    // The registry has already laid binding overrides over an action's own.
    for (const binding of actionBindings(action)) {
      if (live(binding)) result.push({ binding, scope: targetScope, ownerId: null });
    }
  }

  return withRoles(result, actions, ctx.apple);
}

/** `bindings` with each one's spec letting a modifier role a tuning or its `opts.roles` moved be held from the press
 *  on its new keys, as it let the declared ones ({@link withBindingRoleMods}). */
function withRoles(bindings: ScopedBinding[], actions: readonly Action[], apple: boolean): ScopedBinding[] {
  const roled = new Map(actions.filter((a) => a.modifierRoles).map((a) => [a.id, a.modifierRoles!]));
  if (roled.size === 0) return bindings;
  return bindings.map((sb) => {
    const roles = roled.get(sb.binding.actionId);
    if (!roles) return sb;
    const binding = withBindingRoleMods(sb.binding, roles, apple);
    return binding === sb.binding ? sb : { ...sb, binding };
  });
}

/** Whether any live binding's spec passes `test`. Asks no `enabled`, and needs
 *  no event, so nothing is hit-tested to answer it. */
export function anyBinding(ctx: DispatcherContext, test: (spec: GestureBinding['spec']) => boolean): boolean {
  return assembleScopedBindings(ctx).some((sb) => test(sb.binding.spec));
}

function buildActionMap(registry: ActionSource): Map<string, Action> {
  const map = new Map<string, Action>();
  for (const action of registry.list()) {
    map.set(action.id, action);
  }
  return map;
}

/**
 * Match, filter, and order `event`'s candidates. `engaged` is the ids of the
 * entries that own a gesture in flight, which the matcher's phase atoms read.
 */
export function rank(
  event: InputEvent,
  ctx: DispatcherContext,
  engaged: ReadonlySet<string>,
  collectBarred: boolean,
): Ranking {
  const view = ctx.viewId ?? null;
  const outcome = matchSortedWithBarred(
    event, assembleScopedBindings(ctx, event), ctx.apple, engaged, { collectBarred },
  );
  const sorted = preferViewScoped(outcome.matches, view);
  const actionMap = buildActionMap(ctx.actions);
  const ruleCtx = ruleCtxOf(ctx);
  // Asked from the ranking, the filter and the record; a rule runs once per input.
  const held = new Map<Action, boolean>();
  const holds = (a: Action): boolean => {
    if (ruleCtx === undefined) return true;
    let h = held.get(a);
    if (h === undefined) {
      h = isEligible(a, ruleCtx);
      held.set(a, h);
    }
    return h;
  };
  // Ranking the ineligible alongside the rest leaves the survivors in the
  // order ranking them alone would: `preferContextual` only reorders within
  // a run of ties, and every tie's members sit together.
  const ordered = ruleCtx
    ? preferContextual(sorted, (id) => actionMap.get(id), holds, view, ctx.apple)
    : sorted;
  return {
    ordered,
    barred: outcome.barred,
    matched: outcome.matched,
    deadClaim: outcome.deadClaim,
    ...(outcome.claimOwner !== undefined ? { claimOwner: outcome.claimOwner } : {}),
    actionMap,
    ruleCtx,
    apple: ctx.apple,
    eligible: (m) => {
      const a = actionMap.get(m.binding.actionId);
      return a === undefined || holds(a);
    },
  };
}

/** Per action, the params of each binding already judged and what came of it: `enabled` answers per variant, so a
 *  binding is a duplicate only of one with the same action and params. */
function variantsJudged<T>() {
  const byAction = new Map<string, Array<{ params: unknown; value: T }>>();
  return {
    get: (actionId: string, params: unknown): T | undefined =>
      byAction.get(actionId)?.find((v) => sameParams(v.params, params))?.value,
    set(actionId: string, params: unknown, value: T): void {
      const judged = byAction.get(actionId);
      if (judged) judged.push({ params, value });
      else byAction.set(actionId, [{ params, value }]);
    },
  };
}

/** What came of asking a variant: whether its gate passed, and the invocation options of each binding of it run. */
interface Judged {
  passed: boolean;
  ran: unknown[];
}

/** The variants a walk has asked, shared by every pass one input is walked in, so none is asked twice. */
export type WalkMemo = ReturnType<typeof variantsJudged<Judged>>;

/** A {@link WalkMemo} with nothing asked yet: one per input. */
export function createWalkMemo(): WalkMemo {
  return variantsJudged<Judged>();
}

const paramsOfMatch = (match: MatchResult): Record<string, unknown> | undefined =>
  resolveParams(bindingOptionsOf(match.binding)?.params);

/** The binding options besides params that an ongoing action's `start` is handed or begins under. */
function invocationOf(match: MatchResult): unknown {
  const o = bindingOptionsOf(match.binding);
  return { behaviors: o?.behaviors, roles: o?.roles, dragThresholdPx: o?.dragThresholdPx, over: o?.over };
}

/** Whether `match` repeats a variant already judged: one whose gate declined, or one that already ran with the same
 *  invocation options. An ongoing action's `start` may decline under one binding's options and start under another's,
 *  so a binding with options of its own is run again, its gate not asked again. */
function repeats(judged: Judged | undefined, match: MatchResult, action: Action | undefined): boolean {
  if (judged === undefined) return false;
  if (!judged.passed || action?.invoker?.timing !== 'ongoing') return true;
  const invocation = invocationOf(match);
  return judged.ran.some((ran) => sameParams(ran, invocation));
}

/**
 * Walk the ranked survivors, asking each action's `enabled()` in turn. With
 * `attempt`, the first that passes is run and the walk ends unless it bails;
 * without, it is the predicted winner. Each variant of an action, by its binding's params, is asked at most once,
 * across every walk handed the same `tried`.
 */
export function walk(
  r: Ranking,
  event: InputEvent,
  ctx: DispatcherContext,
  attempt: Attempt | null,
  evaluateShadowed: boolean,
  tried: WalkMemo = createWalkMemo(),
): Walked {
  const steps: Walked['steps'] = [];
  let stop: Walked['stop'] = 'exhausted';
  let winner: Walked['winner'] = null;
  for (const match of r.ordered) {
    if (!r.eligible(match)) continue;
    const push = (step: WalkStep): void => { steps.push({ match, step }); };
    const shadowed = stop !== 'exhausted' && !evaluateShadowed;
    // A params thunk is left unread past a winner, since it may read state the winner just changed.
    if (shadowed && typeof bindingOptionsOf(match.binding)?.params === 'function') {
      push({ kind: 'not-asked' });
      continue;
    }
    const actionId = match.binding.actionId;
    const params = paramsOfMatch(match);
    if (actionId === TOOL_OFFHAND_ID && !offhandAllowed(r.ruleCtx?.allowedCapabilities, params)) {
      push({ kind: 'declined', reason: 'mode' });
      continue;
    }
    const action = r.actionMap.get(actionId);
    const earlier = tried.get(actionId, params);
    if (repeats(earlier, match, action)) { push({ kind: 'duplicate' }); continue; }
    if (shadowed) { push({ kind: 'not-asked' }); continue; }
    const judged = earlier ?? { passed: false, ran: [] };
    if (earlier === undefined) tried.set(actionId, params, judged);
    if (!action) {
      if (attempt) reportUnregistered(actionId);
      push({ kind: 'no-such-action' });
      continue;
    }
    // Deps are built before the gate so predicates can read them; the
    // winner's invoke reuses the same bag. Shared with
    // `ActionsRegistry.trigger`, including the dev undeclared-read guard.
    const deps = createActionDeps(action, ctx.depRegistry);
    const gate = action.enabled;
    const enabled = gate && !judged.passed
      ? gateEnabled(action, () => gate(deps, gatePointOf(event), carriedBy(event), params, ctx.viewId))
      : true;
    if (enabled !== true) { push({ kind: 'declined', reason: String(enabled) }); continue; }
    judged.passed = true;
    judged.ran.push(invocationOf(match));
    if (stop !== 'exhausted') { push({ kind: 'outranked' }); continue; }
    if (!attempt) {
      // As a dispatch would: a carry stage the action does not run at passes it, and a hover walks on past a misbound
      // action.
      const fit = invokerFit(event, action);
      if (fit === 'wrong-stage') { push({ kind: 'empty-handle' }); continue; }
      if (fit === 'misbound') { push({ kind: 'misbound' }); continue; }
      push({ kind: 'would-fire' });
      stop = 'fired';
      winner = { match, action, params };
      continue;
    }
    const result = attempt(match, action, deps, params);
    if (result === 'empty-handle') { push({ kind: 'empty-handle' }); continue; }
    push({ kind: 'fired' });
    stop = 'fired';
    winner = { match, action, params };
  }
  return { steps, stop, winner };
}

const firstUnregistered = createFirstSeen();

function reportUnregistered(actionId: string): void {
  if (!firstUnregistered(actionId)) return;
  console.warn(
    `weasel dispatcher: binding resolved actionId "${actionId}" which has `
    + `no registered action. Skipping. (misconfiguration)`,
  );
}

/** Every ranked candidate of the predicting walks one input took, pass by pass, with why it would or would not fire. */
export function verdictsOf(
  passes: ReadonlyArray<{ r: Ranking; walked: Walked }>, evaluateShadowed: boolean,
): ResolvedCandidate[] {
  // A second binding for a variant already judged higher up, in this pass or an earlier one, inherits that verdict:
  // the walks ask each variant once.
  const judged = variantsJudged<ResolvedCandidate['verdict']>();
  return passes.flatMap(({ r, walked }) => passVerdicts(r, walked, evaluateShadowed, judged));
}

function passVerdicts(
  r: Ranking, walked: Walked, evaluateShadowed: boolean,
  judged: ReturnType<typeof variantsJudged<ResolvedCandidate['verdict']>>,
): ResolvedCandidate[] {
  const stepOf = new Map(walked.steps.map((s) => [s.match, s.step]));
  let fired = false;
  const out: ResolvedCandidate[] = [];
  for (const match of r.ordered) {
    const actionId = match.binding.actionId;
    const action = r.actionMap.get(actionId);
    // A binding pointing at an unregistered action can never fire.
    if (!action) continue;

    const params = paramsOfMatch(match);
    let verdict = judged.get(actionId, params);
    if (verdict === undefined) {
      if (!r.eligible(match)) {
        verdict = fired && !evaluateShadowed
          ? { kind: 'shadowed' }
          : { kind: 'ineligible', reason: describeEligible(action.eligible!) };
      } else {
        const step = stepOf.get(match);
        if (step?.kind === 'would-fire') {
          verdict = { kind: 'would-fire' };
          fired = true;
        } else if (step?.kind === 'declined') {
          verdict = { kind: 'disabled', reason: step.reason };
        } else {
          verdict = { kind: 'shadowed' };
        }
      }
      judged.set(actionId, params, verdict);
    } else if (verdict.kind === 'would-fire') {
      // The action already won on an earlier binding; this one never runs.
      verdict = { kind: 'shadowed' };
    }

    out.push({
      actionId,
      action,
      binding: match.binding,
      scope: match.scope,
      ownerId: match.ownerId,
      specificity: specificity(match.binding.spec, r.apple),
      verdict,
    });
  }
  return out;
}
