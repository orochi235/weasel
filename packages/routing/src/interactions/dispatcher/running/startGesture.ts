/** Running the candidate the walk chose for an input: an immediate action at once, an ongoing one into its slot. */
import type { Action } from '../../actions/action';
import type { ActionDeps, DragWatch, InvocationCtx, OngoingHandle, OngoingInvoker } from '../../actions/invoker';
import { resolveParams } from '../../actions/invoker';
import { bindingOptionsOf } from '../../actions/binding';
import { platformRoleKeys, roleKeysOf } from '../../actions/modifierRoles';
import { withImmediateOrigin, withOrigin, withPressScope } from '../../actions/pressScope';
import { beginFacts, tellWatch } from './gestureFacts';
import { gestureIdFor } from '../surface/gestureIds';
import type { GestureRecord, PassedOn } from './gestureRecord';
import { ctxFor, endCtxFor, endGesture, runOnEnd, type GestureRun } from './gestureRun';
import { isEmptyOngoingHandle, type OpenedBy } from './inFlightGestures';
import { carriedBy, gatePointOf } from '../surface/inputFacts';
import { deferredStart } from './deferredStart';
import { inputContinues } from '../routes/invokerFit';
import { uiInvocationCtx } from './invocationCtx';
import type { InputEvent, MatchResult } from '../routes/matcher';
import type { KeymapRouted } from '../routes/keymapRoute';
import type { AttemptResult } from '../routes/walk';

type OngoingAction = Action & { invoker: OngoingInvoker };
const isOngoing = (action: Action): action is OngoingAction => action.invoker?.timing === 'ongoing';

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

/** Open `action`'s watch on the drag `record` begins, at its press and before any threshold, and tell it of the trail
 *  the drag starts with. At a hand-off it is opened with the passing action's watch as `ctx.drag.watch`. A watch that
 *  throws is logged, and the drag goes on unwatched. */
function openWatch(action: OngoingAction, record: GestureRecord, pressCtx: InvocationCtx, passed: DragWatch | undefined): void {
  let watch: DragWatch | undefined;
  try {
    const ctx = passed && pressCtx.drag ? { ...pressCtx, drag: { ...pressCtx.drag, watch: passed } } : pressCtx;
    watch = action.invoker.watch?.(ctx);
  } catch (err) {
    console.error(`weasel dispatcher: action "${action.id}" threw on watch`, err);
    return;
  }
  if (!watch) return;
  record.facts.watch = watch;
  if (pressCtx.drag) pressCtx.drag.watch = watch;
  tellWatch(record.facts);
}

const originFor = (run: GestureRun, event: InputEvent, match: MatchResult) => ({
  ownerId: match.ownerId, dispatcher: run.inFlight.handles,
  at: gatePointOf(event), carried: carriedBy(event), viewId: run.viewId(), scope: run.scope(),
});

/** Start an ongoing action for `event`. Its record goes into the slot with its handle, so until then nothing it does
 *  touches a gesture a callback opened there. */
function startGesture(
  run: GestureRun, event: InputEvent, match: MatchResult, action: OngoingAction, deps: ActionDeps,
  routed: KeymapRouted, taken?: PassedOn,
): AttemptResult {
  const { inFlight } = run;
  const gestureId = gestureIdFor(event);
  const { endings } = run;
  const spent = (): boolean => run.endings !== endings || inFlight.handles.has(gestureId);
  const previous = inFlight.slotOf(gestureId);
  if (previous) {
    const where = event.kind === 'pointerdown' ? whereItIs(event, event) : event;
    if (!endGesture(run, gestureId, where, 'commit', previous) || spent()) return 'fired';
  }
  const record = recordFor(run, event, match, action, routed, taken);
  const origin = originFor(run, event, match);
  const pressCtx = withOrigin(withPressScope(ctxFor(run, event, deps, record.facts), origin.scope), origin);
  if (spent()) return 'fired';
  if (event.kind === 'pointerdown' && action.invoker.watch) openWatch(action, record, pressCtx, taken?.watch);
  if (spent()) return 'fired';
  let begun: ReturnType<typeof startHandle>;
  const continuing = inputContinues(event);
  const starting = continuing ? { id: gestureId, binding: match.binding, ended: false, previous: run.starting } : undefined;
  if (starting) run.starting = starting;
  try {
    begun = startHandle(run, event, match, action, record, pressCtx);
  } catch (err) {
    // As an immediate action's throw: the press is spent, and nothing is left in flight.
    logThrow(action, 'start', err);
    return 'fired';
  } finally {
    if (starting) run.starting = starting.previous;
  }
  const { handle, ...held } = begun;
  // `start` tore the dispatcher down, or a dispatch from inside it opened another gesture in this slot, which keeps it.
  // Empty handle = "matched at the binding level but decided at runtime
  // not to handle this gesture" (missing dep, wrong affordance, wrong
  // selection kind, etc.). The widely-used early-return-empty pattern
  // depends on the dispatcher falling through to the next match —
  // otherwise the binding silently swallows the gesture.
  if (isEmptyOngoingHandle(handle)) return starting?.ended || spent() ? 'fired' : 'empty-handle';
  if (starting?.ended || spent()) {
    // Nothing would end what it returned.
    runOnEnd(gestureId, handle, uiInvocationCtx({}), 'cancel');
    return 'fired';
  }
  // A one-shot input has no later input to end what it started: it starts and commits at once.
  if (!continuing) {
    runOnEnd(gestureId, handle, endCtxFor(run, event, gestureId, record.facts), 'commit');
    return 'fired';
  }
  try {
    inFlight.open(gestureId, handle, match.ownerId, {
      action,
      binding: match.binding,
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

/** Run the candidate the walk chose, one whose invoker fits the input, for `event` routed under `routed`, an immediate one with the `params` its gate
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
  const { invoker } = action;
  if (invoker?.timing === 'immediate') {
    try {
      if (withImmediateOrigin(deps, originFor(run, event, match), () => invoker.run(deps, params)) === 'pass') return 'empty-handle';
    } catch (err) {
      console.error(`weasel dispatcher: action "${action.id}" invoker threw`, err);
    }
    return 'fired';
  }

  if (isOngoing(action)) return startGesture(run, event, match, action, deps, routed, taken);

  // No invoker — action is registered but has nothing to do for this
  // matched binding. Treat as handled (the binding consumed the gesture
  // and the no-op is intentional) to keep dispatch deterministic.
  return 'fired';
}
