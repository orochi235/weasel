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
import type { InputEvent } from './routes/matcher';
import { routeInput } from './routes/routeInput';
import type { PassedOn } from './running/gestureRecord';
import { endAllGestures, pumpGesture, type GestureRun } from './running/gestureRun';
import { pumpDrag } from './running/handOff';
import { invokeAction } from './running/startGesture';
import { createInFlightGestures } from './running/inFlightGestures';
import { createUiOngoing } from './surface/uiOngoing';
import { predictions } from './records/predict';
import { rank, walk, type Attempt } from './routes/walk';
import type { KeymapRouted } from './routes/keymapRoute';
import { ruleCtxOf } from './routes/ranking';
import { createActionDeps } from '../actions/buildDeps';
import type { PressScope } from '../actions/pressScope';

import type { CancelAllOptions, Dispatcher, DispatcherContext } from './contract/dispatcherApi';
import { isUiGestureId } from './surface/gestureIds';

export type {
  CancelAllOptions, Dispatcher, DispatcherContext, KeyReach, ResolveAllOptions, ResolveOnlyResult, ResolvedCandidate, UiOngoingControl,
  UiOngoingStart,
} from './contract/dispatcherApi';
export { createDispatchTrace, createTraceRing } from './records/dispatchTrace';
export type { DispatchTrace, ModeSwitchLogEntry, TraceLogEntry, TraceRing } from './records/dispatchTrace';
export { multiTouchGestureId, pointerGestureId } from './surface/gestureIds';
export { filterEligible, preferContextual } from './routes/ranking';

/** `ctx`'s view as an action it started asks it again later: `ctx` answers its deps and rules live. */
const scopeOf = (ctx: DispatcherContext): PressScope => ({
  depsOf: (action) => createActionDeps(action, ctx.depRegistry),
  dep: (name) => ctx.depRegistry.get(name),
  ruleCtx: () => ruleCtxOf(ctx),
});

/** Build a dispatcher. Input is matched against the `DispatcherContext`'s registry; `getAction`
 *  resolves the ids `beginUiOngoing` starts, and without it that warns and returns `null`. */
export function createDispatcher(opts?: {
  getAction?: (id: string) => Action | undefined;
}): Dispatcher {
  const inFlight = createInFlightGestures(() => notify());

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
    inFlight, viewId: () => routed?.viewId, apple: () => routed?.apple ?? false, toLocal: () => routed?.toLocal,
    scope: () => (routed ? scopeOf(routed) : undefined), endings: 0,
  };
  const invoking = (event: InputEvent, under?: KeymapRouted, taken?: PassedOn): Attempt =>
    (match, action, deps, params) => invokeAction(run, event, match, action, deps, params, under, taken);

  /** Route `event` under `ctx`'s view, platform and mapping, and restore the outer input's after, so a dispatch an
   *  action makes from inside another leaves the outer walk's later candidates their own. */
  function inContext<T>(ctx: DispatcherContext, runInput: () => T): T {
    const outer = routed;
    routed = ctx;
    try {
      return runInput();
    } finally {
      routed = outer;
    }
  }

  function handleRouted(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    if (event.kind === 'pointermove' || event.kind === 'pointerup') {
      return pumpDrag(run, event, ctx, invoking, inFlight.engagedOwners);
    }
    const pumped = pumpGesture(run, event, ctx.keyReach);
    if (pumped !== undefined) return pumped;

    if (event.kind === 'hover') return hover(event, ctx);

    return routeInput(event, ctx, inFlight, invoking, (resume) => notifying(() => inContext(ctx, resume)));
  }

  /** A hover goes through no keymap, and untraced: one arrives per mouse event. */
  function hover(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled' {
    const r = rank(event, ctx, inFlight.engagedOwners(), false);
    return walk(r, event, ctx, invoking(event), false).winner ? 'handled' : 'unhandled';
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
  function notifying<T>(runInput: () => T): T {
    const before = inFlight.handles.size;
    try {
      return runInput();
    } finally {
      if (before > 0 || inFlight.handles.size > 0) notify();
    }
  }
  const cancelAllWithNotify: typeof cancelAll = (reason, opts) => {
    const before = inFlight.handles.size;
    try {
      cancelAll(reason, opts);
    } finally {
      if (before > 0) notify();
    }
  };

  return {
    handleInput: (event, ctx) => notifying(() => inContext(ctx, () => handleRouted(event, ctx))),
    ...predictions(run),
    cancelAll: cancelAllWithNotify,
    inFlight: () => inFlight.handles,
    inFlightCursor: inFlight.cursor,
    subscribe: changed.subscribe,
    getVersion: () => version,
    getActiveAction: inFlight.latest,
    beginUiOngoing: uiOngoing.begin,
  };
}
