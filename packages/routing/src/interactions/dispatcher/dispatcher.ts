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
import { endAllGestures, invokeAction, pumpGesture, type GestureRun } from './gestureRun';
import { handOff } from './handOff';
import { createInFlightGestures } from './inFlightGestures';
import { createUiOngoing } from './uiOngoing';
import { bindsInKeymap, explain, resolveAll, resolveOnly } from './predict';
import { rank, walk, type Attempt } from './walk';
import { routeThroughKeymap } from './keymapRoute';
import type { Ranking, Walked } from './ranking';
import type { Refusal } from '../actions/refusal';

import type { CancelAllOptions, Dispatcher, DispatcherContext } from './dispatcherApi';
import { isUiGestureId } from './gestureIds';

export type {
  CancelAllOptions, Dispatcher, DispatcherContext, KeyReach, ResolveAllOptions, ResolveOnlyResult, ResolvedCandidate, UiOngoingControl,
} from './dispatcherApi';
export { createDispatchTrace, createTraceRing } from './dispatchTrace';
export type { DispatchTrace, ModeSwitchLogEntry, TraceLogEntry, TraceRing } from './dispatchTrace';
export { multiTouchGestureId, pointerGestureId } from './gestureIds';
export { filterEligible, preferContextual } from './ranking';

/** The first action the walk asked whose `enabled` refused, and its answer; `null` when an action it reached passed
 *  its gate (and declined to run, or was misbound), since then not every action reached refused. */
function firstRefusal(r: Ranking, walked: Walked): Refusal | null {
  if (walked.steps.some(({ step }) => step.kind === 'empty-handle' || step.kind === 'misbound')) return null;
  for (const { match, step } of walked.steps) {
    if (step.kind !== 'declined') continue;
    const action = r.actionMap.get(match.binding.actionId);
    if (action) return { action, reason: step.reason };
  }
  return null;
}

/** Say why a routed input went unhandled: a key's refusal to the host, a dead claim to the developer. */
function tellUnhandled(r: Ranking, walked: Walked, event: InputEvent, ctx: DispatcherContext): void {
  if (walked.stop === 'fired') return;
  // A keymap's own pass is followed by the rest when it takes nothing, so only the last pass can find a claim dead.
  if (r.deadClaim && ctx.keymapPass !== 'only') reportDeadClaim(event);
  if (!ctx.refused || event.kind !== 'key' || event.repeat) return;
  const refusal = firstRefusal(r, walked);
  if (refusal) ctx.refused(refusal);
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

  const uiOngoing = createUiOngoing(inFlight, notify, opts?.getAction, () => run.endings);

  // The view the input being handled landed in. Set per `handleInput`, so a
  // pump of an in-flight gesture reports the view it is pinned to.
  let routedView: string | null | undefined;
  let routedApple = false;
  let routedToLocal: DispatcherContext['toLocal'];

  const run: GestureRun = {
    inFlight, facts, viewId: () => routedView, apple: () => routedApple, toLocal: () => routedToLocal, opened: new Map(),
    endings: 0,
  };
  const invoking = (event: InputEvent, keymapPass?: DispatcherContext['keymapPass']): Attempt =>
    (match, action, deps) => invokeAction(run, event, match, action, deps, keymapPass);

  /** Route `event` under `ctx`'s view, platform and mapping, and restore the outer input's after, so a dispatch an
   *  action makes from inside another leaves the outer walk's later candidates their own. */
  function handleInput(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    const outer = [routedView, routedApple, routedToLocal] as const;
    routedView = ctx.viewId;
    routedApple = ctx.apple;
    routedToLocal = ctx.toLocal;
    try {
      return handleRouted(event, ctx);
    } finally {
      [routedView, routedApple, routedToLocal] = outer;
    }
  }

  function handleRouted(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    const pumped = pumpGesture(run, event, ctx.keyReach);
    if (pumped === 'pass') return handOff(run, event, ctx, invoking, inFlight.engagedOwners);
    if (pumped !== undefined) return pumped;

    if (event.kind === 'hover') return hover(event, ctx);

    return routeThroughKeymap(event, ctx, {
      run: (pass, ev) => route(ev, { ...ctx, keymapPass: pass }),
      binds: (ev) => bindsInKeymap(ev, ctx, inFlight.engagedOwners()),
      engaged: () => inFlight.handles.size > 0,
    }) ?? route(event, ctx);
  }

  /** Rank and walk an input no gesture in flight took. */
  function route(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    const trace = ctx.trace?.recording() ? ctx.trace : null;
    const r = rank(event, ctx, inFlight.engagedOwners(), trace !== null);
    const walked = walk(r, event, ctx, invoking(event, ctx.keymapPass), false);
    const outcome: 'handled' | 'unhandled' = walked.stop === 'fired' ? 'handled' : 'unhandled';
    trace?.push(buildDispatchRecord(r, walked, event, ctx, false, outcome));
    tellUnhandled(r, walked, event, ctx);
    return outcome;
  }

  /** A hover claims nothing, so the walk goes on past each binding it fires.
   *  Untraced: one arrives per mouse event. */
  function hover(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    let fired = false;
    const invoke = invoking(event);
    walk(rank(event, ctx, inFlight.engagedOwners(), false), event, ctx, (match, action, deps) => {
      if (invoke(match, action, deps) === 'fired') fired = true;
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
    resolveOnly: (event, ctx) => resolveOnly(event, ctx, inFlight.engagedOwners(), inFlight.handles.size > 0),
    resolveAll: (event, ctx, resolveOpts) =>
      resolveAll(event, ctx, inFlight.engagedOwners(), inFlight.handles.size > 0, resolveOpts),
    explain: (event, ctx, explainOpts) =>
      explain(event, ctx, inFlight.engagedOwners(), inFlight.handles.size > 0, explainOpts),
    cancelAll: cancelAllWithNotify,
    inFlight: () => inFlight.handles,
    inFlightCursor: inFlight.cursor,
    subscribe: changed.subscribe,
    getVersion: () => version,
    getActiveAction: inFlight.latest,
    beginUiOngoing: uiOngoing.begin,
  };
}
