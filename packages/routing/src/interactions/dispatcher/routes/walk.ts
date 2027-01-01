/**
 * The walk: one computation behind dispatch, prediction, and the record.
 * `rank` orders an input's candidates; `walk` asks each in turn, and either
 * runs the first that passes or names it as the predicted winner.
 */
import type { Action, ActionSource } from '../../actions/action';
import { offhandAllowed, TOOL_OFFHAND_ID } from '../../actions/toolOffhand';
import { gateEnabled } from '../../actions/actionEnabled';
import { actionBindings, bindingOptionsOf, type GestureBinding } from '../../actions/binding';
import { NO_OVERRIDES } from '../../actions/bindingOverrides';
import { createActionDeps } from '../../actions/buildDeps';
import { resolveParams, sameParams } from '../../actions/bindingOpts';
import { withBindingRoleMods } from '../../actions/modifierRoles';
import type { ActionDeps } from '../../actions/invoker';
import { assembleEntries, scopeBindings } from '../../../contributions/assemble';
import type { DispatcherContext } from '../contract/dispatcherApi';
import type { WalkStep } from '../records/dispatchRecord';
import { createFirstSeen } from '../records/firstSeen';
import { carriedBy, gatePointOf, immediateRunParams, isBroadcast, pressAffordanceOf, pressIdOf } from '../surface/inputFacts';
import { invokerFit } from './invokerFit';
import type { BindingScope, InputEvent, MatchOutcome, MatchResult, ScopedBinding } from './matcher';
import { affordanceOwnerOf, matchSortedWithBarred } from './matcher';
import {
  isEligible, liveForKeys, liveInView, preferContextual, preferViewScoped, ruleCtxOf,
  type Ranking, type Walked, type WalkedStep,
} from './ranking';

/** What running a candidate came to: `'fired'` ends the walk, `'empty-handle'`
 *  falls through to the next candidate. */
export type AttemptResult = 'fired' | 'empty-handle';
/** Immediate params include the event and binding data seen by the gate. */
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
    ...(ctx.hotkeyHolds ? { hotkeyHolds: ctx.hotkeyHolds } : {}),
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
  const scoped = assembleScopedBindings(ctx, event);
  const match = (withBarred: boolean): MatchOutcome =>
    matchSortedWithBarred(event, scoped, ctx.apple, engaged, { collectBarred: withBarred });
  const outcome = match(collectBarred);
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
  const order = (matches: readonly MatchResult[]): MatchResult[] => {
    const sorted = preferViewScoped(matches, view);
    return ruleCtx ? preferContextual(sorted, (id) => actionMap.get(id), holds, view, ctx.apple) : sorted;
  };
  const ranking: Ranking = {
    ordered: order(outcome.matches),
    exclusive: outcome.exclusive,
    unclaimed: () => {
      const { claimOwner: _passed, ...rest } = ranking;
      const barred = order((collectBarred ? outcome : match(true)).barred);
      return { ...rest, ordered: barred, barred: [], matched: [], exclusive: false };
    },
    barred: outcome.barred,
    matched: outcome.matched,
    hasBindings: scoped.length > 0,
    ...(outcome.claimOwner !== undefined ? { claimOwner: outcome.claimOwner } : {}),
    actionMap,
    ruleCtx,
    apple: ctx.apple,
    eligible: (m) => {
      const a = actionMap.get(m.binding.actionId);
      return a === undefined || holds(a);
    },
  };
  return ranking;
}

/** What came of asking a variant of an action: a step that settled it whatever a binding's other options, else the
 *  invocation options of each binding of it that passed the gate, with what its walk did. */
interface Judged {
  deps?: ActionDeps;
  settled?: WalkedStep;
  ran: Array<{ invocation: unknown; walked: WalkedStep }>;
}

/** The variants a walk has asked, shared by every pass one input is walked in, so none is asked twice: `enabled`
 *  answers per variant (action and params), and remembers invocation options tried before the variant settled. */
export interface WalkMemo {
  get(actionId: string, params: unknown): Judged | undefined;
  set(actionId: string, params: unknown, judged: Judged): void;
}

/** A {@link WalkMemo} with nothing asked yet: one per input. */
export function createWalkMemo(): WalkMemo {
  const byAction = new Map<string, Array<{ params: unknown; judged: Judged }>>();
  return {
    get: (actionId, params) => byAction.get(actionId)?.find((v) => sameParams(v.params, params))?.judged,
    set(actionId, params, judged) {
      const variants = byAction.get(actionId);
      if (variants) variants.push({ params, judged });
      else byAction.set(actionId, [{ params, judged }]);
    },
  };
}

/** `read`, run at the first call and its answer kept. */
function once<T>(read: () => T): () => T {
  let held: { value: T } | undefined;
  return () => (held ??= { value: read() }).value;
}

const PARAMS_THREW = Symbol('binding params threw');
type BindingParams = Record<string, unknown> | undefined | typeof PARAMS_THREW;

export function paramsOfMatch(match: MatchResult): BindingParams {
  try {
    return resolveParams(bindingOptionsOf(match.binding)?.params);
  } catch (err) {
    console.error(`weasel dispatcher: binding params for action "${match.binding.actionId}" threw`, err);
    return PARAMS_THREW;
  }
}

/** Why the walk would not ask `match`'s `enabled` gate at all, or `null` when it would: its action is ineligible or
 *  unregistered, or the active mode bars the variant. `params` resolves the binding's, and is left out while they are
 *  not to be read. */
export function gateBar(
  r: Ranking, match: MatchResult, params?: () => BindingParams,
  passed?: ReadonlySet<string>,
): 'ineligible' | 'unregistered' | 'mode' | 'already-passed' | 'dependency-threw' | null {
  if (!r.eligible(match)) return 'ineligible';
  const { actionId } = match.binding;
  const action = r.actionMap.get(actionId);
  if (!action) return 'unregistered';
  if (passed?.has(actionId)) return 'already-passed';
  if (actionId !== TOOL_OFFHAND_ID || !params) return null;
  const resolved = params();
  if (resolved === PARAMS_THREW) return 'dependency-threw';
  return offhandAllowed(r.ruleCtx?.allowedCapabilities, resolved) ? null : 'mode';
}

/** What `match`'s binding hands `action`'s invoker besides params: the options an ongoing action's `start` is handed or
 *  begins under, or the roles an immediate one's `run` is told of, where it declares any. */
function invocationOf(match: MatchResult, action: Action): unknown {
  const o = bindingOptionsOf(match.binding);
  if (action.invoker?.timing !== 'ongoing') return { roles: action.modifierRoles && o?.roles };
  // `start` is handed the options whole, so any of them, its `id` included, may be what it declines on.
  const { params: _resolvedSeparately, ...options } = o ?? {};
  return options;
}

/** The step `match` repeats, if any: a variant whose gate declined or that fired, or one that already ran with the
 *  same options apart from resolved params. A binding with different invocation options can run after a runtime
 *  decline without asking the same gate again. */
function repeated(judged: Judged | undefined, match: MatchResult, action: Action): WalkedStep | undefined {
  if (judged === undefined) return undefined;
  if (judged.settled) return judged.settled;
  const invocation = invocationOf(match, action);
  return judged.ran.find((r) => sameParams(r.invocation, invocation))?.walked;
}

/**
 * Walk the ranked survivors, asking each action's `enabled()` in turn. With
 * `attempt`, the first that passes is run and the walk ends unless it bails;
 * without, it is the predicted winner. A broadcast input's walk goes on past
 * each it fires, the first the winner. Each action and resolved parameter set
 * passes through its gate once per `tried` memo. After a runtime decline,
 * the action may run with a different set of invocation options.
 */
export function walk(
  r: Ranking,
  event: InputEvent,
  ctx: DispatcherContext,
  attempt: Attempt | null,
  evaluateShadowed: boolean,
  tried: WalkMemo = createWalkMemo(),
  passed?: ReadonlySet<string>,
): Walked {
  const steps: Walked['steps'] = [];
  let stop: Walked['stop'] = 'exhausted';
  let winner: Walked['winner'] = null;
  for (const match of r.ordered) {
    const push = (step: WalkStep, of?: WalkedStep): WalkedStep => {
      const walked = { match, step, ...(of ? { of } : {}) };
      steps.push(walked);
      return walked;
    };
    const shadowed = stop !== 'exhausted' && !evaluateShadowed;
    // A params thunk is left unread past a winner, since it may read state the winner just changed.
    const unread = shadowed && typeof bindingOptionsOf(match.binding)?.params === 'function';
    const readParams = once(() => paramsOfMatch(match));
    const actionId = match.binding.actionId;
    const action = r.actionMap.get(actionId);
    const fit = action && invokerFit(event, action);
    if (!shadowed && fit === 'wrong-stage') {
      if (r.eligible(match)) push({ kind: fit });
      continue;
    }
    const bar = gateBar(r, match, shadowed ? undefined : readParams, passed);
    if (bar === 'ineligible') continue;
    if (bar === 'mode' || bar === 'already-passed' || bar === 'dependency-threw') { push({ kind: 'barred', reason: bar }); continue; }
    if (unread) { push({ kind: 'not-asked' }); continue; }
    if (!action) {
      if (shadowed) { push({ kind: 'not-asked' }); continue; }
      if (attempt) reportUnregistered(actionId);
      push({ kind: 'no-such-action' });
      continue;
    }
    const params = readParams();
    if (params === PARAMS_THREW) { push({ kind: 'barred', reason: 'dependency-threw' }); continue; }
    const earlier = tried.get(actionId, params);
    const of = repeated(earlier, match, action);
    if (of) { push({ kind: 'duplicate' }, of); continue; }
    if (shadowed) { push({ kind: 'not-asked' }); continue; }
    const judged: Judged = earlier ?? { ran: [] };
    if (earlier === undefined) tried.set(actionId, params, judged);
    // Deps are built before the gate so predicates can read them; the
    // winner's invoke reuses the same bag. Shared with
    // `ActionsRegistry.trigger`, including the dev undeclared-read guard.
    let deps: ActionDeps;
    try {
      deps = judged.deps ??= createActionDeps(action, ctx.depRegistry);
    } catch (err) {
      console.error(`weasel dispatcher: dependencies for action "${action.id}" threw`, err);
      judged.settled = push({ kind: 'barred', reason: 'dependency-threw' });
      continue;
    }
    const immediate = action.invoker?.timing === 'immediate';
    const runParams = immediate && (action.enabled || (attempt && stop === 'exhausted'))
      ? immediateRunParams(event, params, { action, binding: match.binding, viewId: ctx.viewId, apple: ctx.apple })
      : params;
    const enabled = action.enabled && judged.ran.length === 0
      ? gateEnabled(action, () => {
        const affordance = action.invoker?.timing === 'ongoing' ? pressAffordanceOf(event) : undefined;
        const gateParams = affordance === undefined ? runParams : { ...params, affordance };
        const args = [deps, gatePointOf(event), carriedBy(event), gateParams, ctx.viewId] as const;
        const pressId = pressIdOf(event);
        return pressId === undefined ? [...args] : [...args, pressId];
      })
      : true;
    if (enabled !== true) { judged.settled = push({ kind: 'declined', reason: String(enabled) }); continue; }
    if (fit === 'misbound') {
      if (attempt) reportMisbound(actionId);
      judged.settled = push({ kind: fit });
      continue;
    }
    // Pushed ahead of the attempt, whose step is filled in once it answers.
    const walked = push({ kind: 'outranked' });
    judged.ran.push({ invocation: invocationOf(match, action), walked });
    if (stop !== 'exhausted') continue;
    if (attempt && attempt(match, action, deps, runParams) === 'empty-handle') {
      walked.step = { kind: 'empty-handle' };
      continue;
    }
    walked.step = { kind: attempt ? 'fired' : 'would-fire' };
    judged.settled = walked;
    winner ??= { match, action, params };
    if (!isBroadcast(event)) stop = 'fired';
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

const firstMisbound = createFirstSeen();

/** Once per action: a hover binding reaches this on every pointer move. */
function reportMisbound(actionId: string): void {
  if (!firstMisbound(actionId)) return;
  console.error(
    `weasel dispatcher: action "${actionId}" has an ongoing invoker but is bound to a hover spec, which has no `
    + 'press to own. Bind it to a drag or pointerDown spec, or give the action an immediate invoker.',
  );
}
