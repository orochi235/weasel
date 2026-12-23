/**
 * Dispatcher orchestrator — pure module, no React, no DOM.
 *
 * ## Precedence and fall-through
 * An exclusive affordance claim first bars every binding that does not
 * consult the affordance. The rest are ranked, best first, by:
 *   1. bindings naming the routed view ahead of every other
 *      (`preferViewScoped`);
 *   2. scope tier: hotkey > active > ambient;
 *   3. specificity within a tier (`specificity()` in `matcher.ts`);
 *   4. an action gated by an `eligible` rule that holds now ahead of one with
 *      no rule (`preferContextual`) — Escape while editing a path exits the
 *      edit rather than resetting the tool;
 *   5. registration order.
 * Candidates whose `eligible` rule is false are dropped first. The dispatcher
 * walks the rest and fires the first action whose `enabled()` returns
 * `true`. If every candidate's `enabled()` returns a disabled reason, the
 * event is unhandled.
 *
 * ## Action-lookup miss behavior
 * When the walk reaches a binding whose `actionId` has no entry in
 * `ctx.actions.list()`, the dispatcher emits `console.warn` and skips it, so
 * the walk goes on to the next candidate as if that binding were absent.
 */

import { createEmitter } from '@weasel-js/registry';
import type { Action } from '../actions/action';
import { reportDeadClaim, type InputEvent } from './matcher';
import { buildDispatchRecord } from './buildDispatchRecord';
import { createGestureFacts } from './gestureFacts';
import { endAllGestures, invokeAction, isHeldAgain, pumpGesture, type GestureRun } from './gestureRun';
import { handOff } from './handOff';
import { createInFlightGestures } from './inFlightGestures';
import { createUiOngoing } from './uiOngoing';
import { bindsInKeymap, explain, firesInKeymap, keymapSettledRecord, resolveAll, resolveOnly, unwalkedRecord } from './predict';
import { createWalkMemo, rank, walk, type Attempt } from './walk';
import { keymapRoutedOf, routeThroughKeymap, type KeymapRouted } from './keymapRoute';
import { ruleCtxOf, type Ranking, type Walked } from './ranking';
import { createActionDeps } from '../actions/buildDeps';
import type { PressScope } from '../actions/pressScope';
import type { Refusal } from '../actions/refusal';

import type { CancelAllOptions, Dispatcher, DispatcherContext } from './dispatcherApi';
import { isUiGestureId } from './gestureIds';

export type {
  CancelAllOptions, Dispatcher, DispatcherContext, KeyReach, ResolveAllOptions, ResolveOnlyResult, ResolvedCandidate, UiOngoingControl,
  UiOngoingStart,
} from './dispatcherApi';
export { createDispatchTrace, createTraceRing } from './dispatchTrace';
export type { DispatchTrace, ModeSwitchLogEntry, TraceLogEntry, TraceRing } from './dispatchTrace';
export { multiTouchGestureId, pointerGestureId } from './gestureIds';
export { filterEligible, preferContextual } from './ranking';

/** `ctx`'s view as an action it started asks it again later: `ctx` answers its deps and rules live. */
const scopeOf = (ctx: DispatcherContext): PressScope => ({
  depsOf: (action) => createActionDeps(action, ctx.depRegistry),
  ruleCtx: () => ruleCtxOf(ctx),
});

/** One walk of an input's candidates: the whole input's, or one keymap pass's. */
interface Pass {
  r: Ranking;
  walked: Walked;
  ctx: DispatcherContext;
}

/** The first action the walks asked whose `enabled` refused, and its answer; `null` when an action they reached passed
 *  its gate (and declined to run), since then not every action reached refused. */
function firstRefusal(passes: readonly Pass[]): Refusal | null {
  const steps = passes.flatMap(({ r, walked }) => walked.steps.map((s) => ({ r, ...s })));
  if (steps.some(({ step }) => step.kind === 'empty-handle')) return null;
  for (const { r, match, step } of steps) {
    if (step.kind !== 'declined') continue;
    const action = r.actionMap.get(match.binding.actionId);
    if (action) return { action, reason: step.reason };
  }
  return null;
}

/** Say why an input its walks left unhandled went so: a key's refusal to the host, a dead claim to the developer. */
function tellUnhandled(passes: readonly Pass[], event: InputEvent): void {
  const last = passes.at(-1);
  if (!last) return;
  // A keymap's own pass is followed by the rest when it takes nothing, so only the last pass can find a claim dead.
  if (last.r.deadClaim && last.ctx.keymapPass !== 'only') reportDeadClaim(event);
  if (!last.ctx.refused || event.kind !== 'key' || event.repeat) return;
  const refusal = firstRefusal(passes);
  if (refusal) last.ctx.refused(refusal);
}

/** Build a dispatcher. Input is matched against the `DispatcherContext`'s registry; `getAction`
 *  resolves the ids `beginUiOngoing` starts, and without it that warns and returns `null`. */
export function createDispatcher(opts?: {
  getAction?: (id: string) => Action | undefined;
}): Dispatcher {
  const inFlight = createInFlightGestures(() => notify());
  const facts = createGestureFacts();

  /** Subscribers fired after every state mutation. Layers that read from
   *  `inFlight()` use this to know when to re-render. */
  const changed = createEmitter();
  /** Bumped before the callbacks run, so a subscriber that re-reads
   *  `getVersion()` synchronously inside its callback already sees the new
   *  value (what `useSyncExternalStore` does). */
  let version = 0;
  function notify(): void {
    version++;
    changed.emit();
  }

  const uiOngoing = createUiOngoing(inFlight, notify, opts?.getAction);

  // The context of the input being handled. Set per `handleInput`, so a pump
  // of an in-flight gesture reports the view it is pinned to.
  let routed: DispatcherContext | undefined;

  const run: GestureRun = {
    inFlight, facts, viewId: () => routed?.viewId, apple: () => routed?.apple ?? false, toLocal: () => routed?.toLocal,
    scope: () => (routed ? scopeOf(routed) : undefined), opened: new Map(), endings: 0,
  };
  const invoking = (event: InputEvent, under?: KeymapRouted): Attempt =>
    (match, action, deps, params) => invokeAction(run, event, match, action, deps, params, under);

  /** Route `event` under `ctx`'s view, platform and mapping, and restore the outer input's after, so a dispatch an
   *  action makes from inside another leaves the outer walk's later candidates their own. */
  function handleInput(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    const outer = routed;
    routed = ctx;
    try {
      return handleRouted(event, ctx);
    } finally {
      routed = outer;
    }
  }

  function handleRouted(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    const pumped = pumpGesture(run, event, ctx.keyReach);
    if (pumped === 'pass') return handOff(run, event, ctx, invoking, inFlight.engagedOwners);
    if (pumped !== undefined) return pumped;

    if (event.kind === 'hover') return hover(event, ctx);

    return route(event, ctx);
  }

  /** Rank and walk an input no gesture in flight took, through any open keymap's passes, and record it once, from
   *  every pass walked and the outcome the routing settled on. */
  function route(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    const trace = ctx.trace?.recording() ? ctx.trace : null;
    const passes: Pass[] = [];
    // A keymap's pass and the passes after it are one input: an action one of them asked, the rest do not ask again.
    const tried = createWalkMemo();
    const walkPass = (passCtx: DispatcherContext): 'handled' | 'unhandled' => {
      const r = rank(event, passCtx, inFlight.engagedOwners(), trace !== null);
      const walked = walk(r, event, passCtx, invoking(event, keymapRoutedOf(passCtx)), false, tried);
      passes.push({ r, walked, ctx: passCtx });
      return walked.stop === 'fired' ? 'handled' : 'unhandled';
    };
    const outcome = routeThroughKeymap(event, ctx, {
      run: (pass) => walkPass({ ...ctx, keymapPass: pass }),
      binds: (ev) => bindsInKeymap(ev, ctx, inFlight.engagedOwners()),
      fires: (ev) => firesInKeymap(ev, ctx, inFlight.engagedOwners()),
      engaged: () => inFlight.handles.size > 0,
    }) ?? walkPass(ctx);
    trace?.push(passes.length > 0
      ? buildDispatchRecord(passes, event, ctx, false, outcome)
      : keymapSettledRecord(event, ctx, inFlight.engagedOwners(), false, outcome));
    if (outcome === 'unhandled') tellUnhandled(passes, event);
    return outcome;
  }

  /** A hover claims nothing, so the walk goes on past each binding it fires.
   *  Untraced: one arrives per mouse event. */
  function hover(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    let fired = false;
    const invoke = invoking(event);
    walk(rank(event, ctx, inFlight.engagedOwners(), false), event, ctx, (match, action, deps, params) => {
      if (invoke(match, action, deps, params) === 'fired') fired = true;
      return 'empty-handle';
    }, false);
    return fired ? 'handled' : 'unhandled';
  }

  function cancelAll(reason: 'commit' | 'cancel', opts?: CancelAllOptions): void {
    if (!opts?.keepUi) uiOngoing.clear();
    endAllGestures(run, reason, opts?.keepUi ? isUiGestureId : undefined);
  }

  // Wrap handleInput + cancelAll to notify once per invocation that found or
  // left a gesture in flight. Done at the boundary (not inside the match
  // loop) so a start, a pump, and an end each fire exactly one notify. An
  // event with nothing in flight on either side changed nothing a subscriber
  // reads, and hover sends one per mouse move.
  const handleInputWithNotify: typeof handleInput = (event, ctx) => {
    const before = inFlight.handles.size;
    try {
      return handleInput(event, ctx);
    } finally {
      if (before > 0 || inFlight.handles.size > 0) notify();
    }
  };
  const cancelAllWithNotify: typeof cancelAll = (reason, opts) => {
    const before = inFlight.handles.size;
    try {
      cancelAll(reason, opts);
    } finally {
      if (before > 0) notify();
    }
  };

  return {
    handleInput: handleInputWithNotify,
    // A press of a key already held is taken with no action run, before any keymap or walk.
    resolveOnly: (event, ctx) =>
      (isHeldAgain(run, event) ? null : resolveOnly(event, ctx, inFlight.engagedOwners(), inFlight.handles.size > 0)),
    resolveAll: (event, ctx, resolveOpts) => (isHeldAgain(run, event)
      ? []
      : resolveAll(event, ctx, inFlight.engagedOwners(), inFlight.handles.size > 0, resolveOpts)),
    explain: (event, ctx, explainOpts) => (isHeldAgain(run, event)
      ? unwalkedRecord(event, ctx, inFlight.engagedOwners(), true, 'handled')
      : explain(event, ctx, inFlight.engagedOwners(), inFlight.handles.size > 0, explainOpts)),
    cancelAll: cancelAllWithNotify,
    inFlight: () => inFlight.handles,
    inFlightCursor: inFlight.cursor,
    subscribe: changed.subscribe,
    getVersion: () => version,
    getActiveAction: inFlight.latest,
    beginUiOngoing: uiOngoing.begin,
  };
}
