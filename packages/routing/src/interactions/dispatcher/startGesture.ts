/** Running the candidate the walk chose for an input: an immediate action at once, an ongoing one into its slot. */
import type { Action } from '../actions/action';
import type { ActionDeps, InvocationCtx, OngoingHandle, OngoingInvoker } from '../actions/invoker';
import { resolveParams } from '../actions/invoker';
import { bindingOptionsOf } from '../actions/binding';
import { platformRoleKeys, roleKeysOf } from '../actions/modifierRoles';
import { beginFacts } from './gestureFacts';
import { gestureIdFor } from './gestureIds';
import type { GestureRecord, PassedOn } from './gestureRecord';
import { ctxFor, endCtxFor, endGesture, runOnEnd, type GestureRun } from './gestureRun';
import { isEmptyOngoingHandle, type OpenedBy } from './inFlightGestures';
import { immediateRunParams } from './inputFacts';
import { invokerFit } from './invokerFit';
import { deferredStart } from './deferredStart';
import { createFirstSeen } from './firstSeen';
import { uiInvocationCtx } from './invocationCtx';
import type { InputEvent, MatchResult } from './matcher';
import type { KeymapRouted } from './keymapRoute';
import type { AttemptResult } from './walk';

type OngoingAction = Action & { invoker: OngoingInvoker };
const isOngoing = (action: Action): action is OngoingAction => action.invoker?.timing === 'ongoing';

const firstMisbound = createFirstSeen();

/** Once per action: a hover binding reaches this on every pointer move. */
function reportMisbound(actionId: string): void {
  if (!firstMisbound(actionId)) return;
  console.error(
    `weasel dispatcher: action "${actionId}" has an ongoing invoker but is bound to a hover spec, which has no `
    + 'press to own. Bind it to a drag or pointerDown spec, or give the action an immediate invoker.',
  );
}


function recordFor(
  run: GestureRun, event: InputEvent, match: MatchResult, action: OngoingAction, routed: KeymapRouted, taken?: PassedOn,
): GestureRecord {
  const roleKeys = roleKeysOf(action.modifierRoles, match.binding.opts?.roles);
  return {
    facts: beginFacts(event, roleKeys && platformRoleKeys(roleKeys, run.apple()), taken?.trail),
    ...(event.kind === 'pointerdown'
      ? { drag: { event, action: action.id, passed: taken?.passed ?? new Set(), routed } }
      : {}),
  };
}

/** The event to end `press`'s pointer's drag with where it last was, rather than at a press. */
const whereItIs = (press: InputEvent & { kind: 'pointerdown' }, mods: Pick<InputEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): InputEvent => ({
  kind: 'pointercancel',
  ...(press.pointerId !== undefined ? { pointerId: press.pointerId } : {}),
  altKey: mods.altKey, ctrlKey: mods.ctrlKey, metaKey: mods.metaKey, shiftKey: mods.shiftKey,
});

const logThrow = (action: Action, on: 'start' | 'subscribe', err: unknown): void => {
  console.error(`weasel dispatcher: action "${action.id}" threw on ${on}`, err);
};

/** Call `action`'s `start`, or hold it behind its drag threshold. Throws what `start` throws. */
function startHandle(
  run: GestureRun, event: InputEvent, match: MatchResult, action: OngoingAction, record: GestureRecord, pressCtx: InvocationCtx,
): { handle: OngoingHandle } & Pick<OpenedBy, 'started' | 'crossedBy'> {
  const { invoker } = action;
  const begin = () => invoker.start(pressCtx, bindingOptionsOf(match.binding));
  // A drag's alone: an action bound to the press itself starts there.
  if (event.kind !== 'pointerdown' || event.stage === 'press') return { handle: begin() };
  const threshold = match.binding.opts?.dragThresholdPx ?? invoker.dragThresholdPx;
  if (threshold === undefined || threshold <= 0) return { handle: begin() };
  const gestureId = gestureIdFor(event);
  return deferredStart(begin, threshold, (err, on, { modifiers: m }) => {
    logThrow(action, on, err);
    // Only its own: a `start` that canceled may have opened a fresh drag in this slot before it threw.
    if (run.inFlight.recordOf(gestureId) === record) {
      endGesture(run, gestureId, whereItIs(event, { altKey: m.alt, ctrlKey: m.ctrl, metaKey: m.meta, shiftKey: m.shift }), 'cancel');
    }
  }, pressCtx.screen);
}

/** Start an ongoing action for `event`. Its record goes into the slot with its handle, so until then nothing it does
 *  touches a gesture a callback opened there. */
function startGesture(
  run: GestureRun, event: InputEvent, match: MatchResult, action: OngoingAction, deps: ActionDeps,
  routed: KeymapRouted, taken?: PassedOn,
): AttemptResult {
  const { inFlight } = run;
  const gestureId = gestureIdFor(event);
  // A gesture no later input continues (a key, a click, a wheel) is ended by nothing else.
  endGesture(run, gestureId, event.kind === 'pointerdown' ? whereItIs(event, event) : event, 'commit');
  // Its end opened another here, which keeps the slot: the press is spent.
  if (inFlight.handles.has(gestureId)) return 'fired';
  const record = recordFor(run, event, match, action, routed, taken);
  const pressCtx = ctxFor(run, event, deps, record.facts);
  const { endings } = run;
  let begun: ReturnType<typeof startHandle>;
  try {
    begun = startHandle(run, event, match, action, record, pressCtx);
  } catch (err) {
    // As an immediate action's throw: the press is spent, and nothing is left in flight.
    logThrow(action, 'start', err);
    return 'fired';
  }
  const { handle, ...held } = begun;
  // `start` tore the dispatcher down, or a dispatch from inside it opened another gesture in this slot, which keeps it.
  const spent = run.endings !== endings || inFlight.handles.has(gestureId);
  // Empty handle = "matched at the binding level but decided at runtime
  // not to handle this gesture" (missing dep, wrong affordance, wrong
  // selection kind, etc.). The widely-used early-return-empty pattern
  // depends on the dispatcher falling through to the next match —
  // otherwise the binding silently swallows the gesture.
  if (isEmptyOngoingHandle(handle)) return spent ? 'fired' : 'empty-handle';
  if (spent) {
    // Nothing would end what it returned.
    runOnEnd(gestureId, handle, uiInvocationCtx({}), 'cancel');
    return 'fired';
  }
  try {
    inFlight.open(gestureId, handle, match.ownerId, {
      action,
      over: match.binding.opts?.over === true,
      params: () => resolveParams(bindingOptionsOf(match.binding)?.params),
      ...held,
      record,
    });
  } catch (err) {
    // As a throw from `start`: the press is spent, and nothing is left in flight.
    logThrow(action, 'subscribe', err);
    runOnEnd(gestureId, handle, endCtxFor(run, event, gestureId, record.facts), 'cancel');
  }
  return 'fired';
}

/** Run the candidate the walk chose, for `event` routed under `routed`, an immediate one with the `params` its gate
 *  passed, and a drag's taker going on from `taken`. */
export function invokeAction(
  run: GestureRun,
  event: InputEvent,
  match: MatchResult,
  action: Action,
  deps: ActionDeps,
  params: Record<string, unknown> | undefined,
  routed: KeymapRouted = { keymapPass: undefined, keymap: null },
  taken?: PassedOn,
): AttemptResult {
  const fit = invokerFit(event, action);
  if (fit === 'wrong-stage') return 'empty-handle';

  if (action.invoker?.timing === 'immediate') {
    try {
      const runParams = immediateRunParams(event, params, {
        action, binding: match.binding, viewId: run.viewId(), apple: run.apple(),
      });
      if (action.invoker.run(deps, runParams) === 'pass') return 'empty-handle';
    } catch (err) {
      console.error(`weasel dispatcher: action "${action.id}" invoker threw`, err);
    }
    return 'fired';
  }

  if (isOngoing(action)) {
    if (fit === 'misbound') {
      reportMisbound(action.id);
      return 'empty-handle';
    }
    return startGesture(run, event, match, action, deps, routed, taken);
  }

  // No invoker — action is registered but has nothing to do for this
  // matched binding. Treat as handled (the binding consumed the gesture
  // and the no-op is intentional) to keep dispatch deterministic.
  return 'fired';
}
