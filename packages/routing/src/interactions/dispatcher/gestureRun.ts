/**
 * Running a gesture's ongoing handle: starting it for the candidate the walk
 * chose, feeding it the events that continue it, and ending it.
 */
import type { Action } from '../actions/action';
import type { ActionDeps, DragSample, InvocationCtx, OngoingHandle } from '../actions/invoker';
import { resolveParams } from '../actions/invoker';
import { bindingOptionsOf } from '../actions/binding';
import { platformRoleKeys, roleKeysOf } from '../actions/modifierRoles';
import { withPressScope, type PressScope } from '../actions/pressScope';
import type { DispatcherContext, KeyReach } from './dispatcherApi';
import type { GestureFactsStore } from './gestureFacts';
import { gestureIdFor, isMultiTouchGestureId } from './gestureIds';
import { isEmptyOngoingHandle, type InFlightGestures } from './inFlightGestures';
import { immediateRunParams } from './inputFacts';
import { invokerFit } from './invokerFit';
import { deferredStart } from './deferredStart';
import { createFirstSeen } from './firstSeen';
import { buildInvocationCtx, endingCtx, uiInvocationCtx } from './invocationCtx';
import type { InputEvent, MatchResult } from './matcher';
import type { KeymapRouted } from './keymapRoute';
import type { AttemptResult } from './walk';

/** What one dispatcher's gestures run against. */
export interface GestureRun {
  inFlight: InFlightGestures;
  facts: GestureFactsStore;
  /** The view the input being handled landed in, so a pump of an in-flight
   *  gesture reports the view it is pinned to. */
  viewId(): string | null | undefined;
  /** The deps and rule context of the view the input being handled was routed to, answered live. */
  scope(): PressScope | undefined;
  /** Whether `'mod'` is Cmd, for the input being handled. */
  apple(): boolean;
  /** The host's client-to-surface mapping, for the input being handled. */
  toLocal(): DispatcherContext['toLocal'];
  /** Each pointer drag in flight: the press that opened it, the action running it, and those that passed it on. */
  opened: Map<string, Opened>;
  /** Advances each time every gesture is ended at once, so a `start` that tore the dispatcher down is seen. */
  endings: number;
}

/** A pointer drag's press, its action, and the actions that handed it off. */
export interface Opened {
  event: InputEvent;
  action: string;
  passed: ReadonlySet<string>;
  /** The keymap pass the press was routed under and the keymap it reached, which a hand-off ranks the press under
   *  again, even once that keymap has closed. */
  routed: KeymapRouted;
}

type Reason = 'commit' | 'cancel';
type Outcome = 'handled' | 'unhandled';
/** `'pass'`: the drag's handle handed it off (`OngoingHandle.onMove`), and the dispatcher must offer it on. */
export type Pumped = Outcome | 'pass';

const ctxFor = (run: GestureRun, event: InputEvent, deps: ActionDeps, gestureId: string): InvocationCtx =>
  buildInvocationCtx(event, deps, run.viewId(), run.facts.of(gestureId), run.toLocal());

function runOnEnd(gestureId: string, handle: OngoingHandle, endCtx: InvocationCtx, reason: Reason): void {
  try {
    handle.onEnd?.(endCtx, reason);
  } catch (err) {
    console.error(`weasel dispatcher: gesture "${gestureId}" threw on onEnd`, err);
  }
}

/** Run a handle's `onMove` or `onWheel`, logging a throw as the other handle callbacks' are. */
function feed<R>(gestureId: string, key: 'onMove' | 'onWheel', call: () => R): R | undefined {
  try {
    return call();
  } catch (err) {
    console.error(`weasel dispatcher: gesture "${gestureId}" threw on ${key}`, err);
    return undefined;
  }
}

/** The context a gesture's `onEnd` is handed for `event`. A host mapping that throws is logged, and the context is
 *  built without it, so carries no `screenDelta`: the gesture still ends. */
function endCtxFor(run: GestureRun, event: InputEvent, gestureId: string): InvocationCtx {
  const facts = run.facts.of(gestureId);
  try {
    return endingCtx(buildInvocationCtx(event, {}, run.viewId(), facts, run.toLocal()));
  } catch (err) {
    console.error(`weasel dispatcher: gesture "${gestureId}" could not map its end to the surface`, err);
    const ctx = endingCtx(buildInvocationCtx(event, {}, run.viewId(), facts));
    if (ctx.drag === undefined) return ctx;
    const { screenDelta: _unmapped, ...drag } = ctx.drag;
    return { ...ctx, drag };
  }
}

/** End one in-flight gesture. It is out of flight before its `onEnd` runs,
 *  so an `onEnd` that throws, or that reads the dispatcher, sees it gone. */
function endGesture(run: GestureRun, gestureId: string, event: InputEvent, reason: Reason): boolean {
  if (!run.inFlight.handles.has(gestureId)) return false;
  const endCtx = endCtxFor(run, event, gestureId);
  // Ahead of `take`, whose unsubscribe may open a fresh drag in this slot with facts of its own.
  run.facts.drop(gestureId);
  run.opened.delete(gestureId);
  const handle = run.inFlight.take(gestureId)!;
  runOnEnd(gestureId, handle, endCtx, reason);
  return true;
}

/** A drag ended by a pass: the press that opened it and its keymap pass, every action not to offer it to, and the
 *  trail it had drawn. */
export interface Passed {
  event: InputEvent;
  routed: KeymapRouted;
  skip: Set<string>;
  trail: readonly DragSample[];
}

/** End a drag whose handle passed it. */
export function endPassed(run: GestureRun, event: InputEvent): Passed | null {
  const gestureId = gestureIdFor(event);
  const opened = run.opened.get(gestureId);
  if (opened === undefined) return null;
  // A copy: the passing handle's `onEnd` may keep the live trail it is handed.
  const trail = [...(run.facts.of(gestureId).points ?? [])];
  endGesture(run, gestureId, event, 'cancel');
  return { event: opened.event, routed: opened.routed, skip: new Set([...opened.passed, opened.action]), trail };
}

/** If the drag `event` belongs to was taken, mark it never to go back to `passed.skip` and give it the trail drawn
 *  before `event`, which the taker is handed next and samples itself. */
export function notePassed(run: GestureRun, event: InputEvent, passed: Passed): void {
  const gestureId = gestureIdFor(event);
  const opened = run.opened.get(gestureId);
  if (opened === undefined) return;
  opened.passed = new Set([...opened.passed, ...passed.skip]);
  run.facts.resumeTrail(gestureId, passed.trail.slice(0, -1));
}

function endMultiTouch(run: GestureRun, event: InputEvent, reason: Reason, except?: string): boolean {
  let ended = false;
  for (const id of [...run.inFlight.handles.keys()]) {
    if (isMultiTouchGestureId(id) && id !== except) ended = endGesture(run, id, event, reason) || ended;
  }
  return ended;
}

/** End every gesture in flight, with a context that carries no event. */
export function endAllGestures(run: GestureRun, reason: Reason, keep?: (gestureId: string) => boolean): void {
  const stubCtx = uiInvocationCtx({});
  // Only the ending gestures' facts, and before `takeAll` runs their unsubscribes, which may open fresh ones.
  for (const gestureId of run.inFlight.handles.keys()) {
    if (keep?.(gestureId)) continue;
    run.facts.drop(gestureId);
    run.opened.delete(gestureId);
  }
  const ending = run.inFlight.takeAll(keep);
  run.endings++;
  for (const [gestureId, handle] of ending) runOnEnd(gestureId, handle, stubCtx, reason);
}

/** Whether `event` presses a key already held in flight, which a dispatch takes and runs no action for. */
export function isHeldAgain(run: GestureRun, event: InputEvent): boolean {
  return event.kind === 'keyHeld' && event.phase === 'down' && run.inFlight.handles.has(gestureIdFor(event));
}

/**
 * Feed `event` to the gesture it continues. `undefined` when it continues
 * none and may start one. A key's release that carries `reach` ends only a
 * gesture whose binding that reach covers, as its press would have started one.
 */
export function pumpGesture(run: GestureRun, event: InputEvent, reach?: KeyReach): Pumped | undefined {
  const { inFlight } = run;
  const ended = (reason: Reason): Outcome =>
    (endGesture(run, gestureIdFor(event), event, reason) ? 'handled' : 'unhandled');

  if (event.kind === 'keyHeld' && event.phase === 'up') {
    if (reach !== undefined && !(inFlight.openedOver(gestureIdFor(event)) ? reach.over : reach.held)) return 'unhandled';
    return ended('commit');
  }

  // A key-held DOWN for an already-engaged key is a no-op. Autorepeat
  // keydowns would otherwise fire `start()` again — each start pushes an
  // offhand hotkey, only one keyup ever fires onEnd, so the stack would leak.
  if (event.kind === 'keyHeld' && event.phase === 'down') return isHeldAgain(run, event) ? 'handled' : undefined;

  if (event.kind === 'pointermove') {
    const gestureId = gestureIdFor(event);
    const handle = inFlight.handles.get(gestureId);
    if (!handle) return 'unhandled';
    run.facts.sample(gestureId, event);
    if (!handle.onMove) return 'unhandled';
    const said = feed(gestureId, 'onMove', () => handle.onMove!(ctxFor(run, event, {}, gestureId)));
    // The pass is the handle's that heard the move, not a drag its callback opened in the same slot.
    const passed = said === 'pass' && inFlight.handles.get(gestureId) === handle && run.opened.has(gestureId);
    return passed ? 'pass' : 'handled';
  }

  // A wheel continues no gesture of its own, but one in flight may claim it.
  // The newest first, as with the cursor; one a newer handle's callback ended is skipped.
  if (event.kind === 'wheel') {
    for (const [gestureId, handle] of [...inFlight.handles].reverse()) {
      if (inFlight.handles.get(gestureId) !== handle) continue;
      if (feed(gestureId, 'onWheel', () => handle.onWheel?.(ctxFor(run, event, {}, gestureId))) === true) {
        return 'handled';
      }
    }
    return undefined;
  }

  if (event.kind === 'carry') return pumpCarry(run, event);

  if (event.kind === 'pointerup') return ended('commit');
  if (event.kind === 'pointercancel') return ended('cancel');

  // The id carries the finger count the gesture opened with, which the hand
  // has just left, so a multitouch gesture ends by prefix.
  if (event.kind === 'multitouch' && event.end !== undefined) {
    return endMultiTouch(run, event, event.end) ? 'handled' : 'unhandled';
  }

  if (event.kind === 'multitouch' && event.centroid !== undefined) {
    const gestureId = gestureIdFor(event);
    const handle = inFlight.handles.get(gestureId);
    if (handle) {
      run.facts.turn(gestureId, event);
      feed(gestureId, 'onMove', () => handle.onMove?.(ctxFor(run, event, {}, gestureId)));
      return 'handled';
    }
    // A hand is doing one multitouch gesture at a time, but the gesture id
    // carries the finger count — so a finger landing mid-gesture names a
    // different one, and the handle the hand has left is canceled here. (A
    // finger lifting arrives as an `end` event, above.)
    endMultiTouch(run, event, 'cancel', gestureId);
    // With no handle in flight, the first multitouch event can start one.
  }
  return undefined;
}

/** A carry's moves, release and leave go to the handle it started. A move or
 *  a release with none in flight may still be taken by the walk. */
function pumpCarry(run: GestureRun, event: InputEvent & { kind: 'carry' }): Outcome | undefined {
  if (event.stage === 'enter') return undefined;
  const gestureId = gestureIdFor(event);
  const handle = run.inFlight.handles.get(gestureId);
  if (!handle) return event.stage === 'leave' ? 'unhandled' : undefined;
  if (event.stage === 'move') {
    feed(gestureId, 'onMove', () => handle.onMove?.(ctxFor(run, event, {}, gestureId)));
    return 'handled';
  }
  return endGesture(run, gestureId, event, event.stage === 'drop' ? 'commit' : 'cancel') ? 'handled' : 'unhandled';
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

/** Run the candidate the walk chose, for `event` routed under `routed`, an immediate one with the `params` its gate passed. */
export function invokeAction(
  run: GestureRun,
  event: InputEvent,
  match: MatchResult,
  action: Action,
  deps: ActionDeps,
  params: Record<string, unknown> | undefined,
  routed: KeymapRouted = { keymapPass: undefined, keymap: null },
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

  if (action.invoker?.timing === 'ongoing') {
    if (fit === 'misbound') {
      reportMisbound(action.id);
      return 'empty-handle';
    }
    const gestureId = gestureIdFor(event);
    // A gesture no later input continues (a key, a click, a wheel) is ended by nothing else.
    endGesture(run, gestureId, event, 'commit');
    const roleKeys = roleKeysOf(action.modifierRoles, match.binding.opts?.roles);
    run.facts.begin(gestureId, event, roleKeys && platformRoleKeys(roleKeys, run.apple()));
    const { invoker } = action;
    const pressCtx = withPressScope(ctxFor(run, event, deps, gestureId), run.scope());
    const begin = () => invoker.start(pressCtx, bindingOptionsOf(match.binding));
    // A drag's alone: an action bound to the press itself starts there.
    const threshold = event.kind === 'pointerdown' && event.stage !== 'press'
      ? match.binding.opts?.dragThresholdPx ?? invoker.dragThresholdPx
      : undefined;
    // As an immediate action's throw: the press is spent, and nothing is left in flight.
    const threw = (err: unknown, on: 'start' | 'subscribe' = 'start'): void => {
      console.error(`weasel dispatcher: action "${action.id}" threw on ${on}`, err);
    };
    const endings = run.endings;
    let handle: OngoingHandle;
    let started: (() => boolean) | undefined;
    try {
      if (threshold !== undefined && threshold > 0) {
        ({ handle, started } = deferredStart(begin, threshold, (err, on) => {
          threw(err, on);
          // Only its own: a `start` that canceled may have opened a fresh drag in this slot before it threw.
          if (run.inFlight.handles.get(gestureId) === handle) endGesture(run, gestureId, event, 'cancel');
        }, pressCtx.screen));
      } else {
        handle = begin();
      }
    } catch (err) {
      threw(err);
      run.facts.drop(gestureId);
      return 'fired';
    }
    // Empty handle = "matched at the binding level but decided at runtime
    // not to handle this gesture" (missing dep, wrong affordance, wrong
    // selection kind, etc.). The widely-used early-return-empty pattern
    // depends on the dispatcher falling through to the next match —
    // otherwise the binding silently swallows the gesture.
    // A dispatch from inside `start` opened another gesture in this slot, which keeps it.
    const displaced = run.inFlight.handles.has(gestureId);
    if (isEmptyOngoingHandle(handle)) {
      // A `start` that tore the dispatcher down or gave the slot away spent the input, though it returned nothing.
      if (displaced || run.endings !== endings) return 'fired';
      // A later match, still on the same event, starts from a fresh slate.
      run.facts.drop(gestureId);
      return 'empty-handle';
    }
    if (run.endings !== endings || displaced) {
      // `start` tore the dispatcher down or gave the slot away, and nothing would end what it returned.
      runOnEnd(gestureId, handle, uiInvocationCtx({}), 'cancel');
      return 'fired';
    }
    let open: boolean;
    try {
      open = run.inFlight.open(gestureId, handle, match.ownerId, {
        action,
        over: match.binding.opts?.over === true,
        params: () => resolveParams(bindingOptionsOf(match.binding)?.params),
        ...(started ? { started } : {}),
      });
    } catch (err) {
      // As a throw from `start`: the press is spent, and nothing is left in flight.
      console.error(`weasel dispatcher: action "${action.id}" threw on subscribe`, err);
      const endCtx = endCtxFor(run, event, gestureId);
      run.facts.drop(gestureId);
      runOnEnd(gestureId, handle, endCtx, 'cancel');
      return 'fired';
    }
    // A listener its subscription told at once canceled it, and ended it.
    if (!open) return 'fired';
    if (event.kind === 'pointerdown') run.opened.set(gestureId, { event, action: action.id, passed: new Set(), routed });
    return 'fired';
  }

  // No invoker — action is registered but has nothing to do for this
  // matched binding. Treat as handled (the binding consumed the gesture
  // and the no-op is intentional) to keep dispatch deterministic.
  return 'fired';
}
