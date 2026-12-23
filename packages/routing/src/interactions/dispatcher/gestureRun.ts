/** Running a gesture's ongoing handle once it is in flight: feeding it the events that continue it, and ending it. */
import type { ActionDeps, InvocationCtx, OngoingHandle } from '../actions/invoker';
import type { DispatcherContext, KeyReach } from './dispatcherApi';
import { turnFingers, type GestureFacts } from './gestureFacts';
import { gestureIdFor, isMultiTouchGestureId } from './gestureIds';
import type { GestureRecord, OpenedDrag, PassedOn } from './gestureRecord';
import type { InFlightGestures } from './inFlightGestures';
import { buildInvocationCtx, endingCtx, uiInvocationCtx } from './invocationCtx';
import type { InputEvent } from './matcher';

/** What one dispatcher's gestures run against. */
export interface GestureRun {
  inFlight: InFlightGestures;
  /** The view the input being handled landed in, so a pump of an in-flight
   *  gesture reports the view it is pinned to. */
  viewId(): string | null | undefined;
  /** Whether `'mod'` is Cmd, for the input being handled. */
  apple(): boolean;
  /** The host's client-to-surface mapping, for the input being handled. */
  toLocal(): DispatcherContext['toLocal'];
  /** Advances each time every gesture is ended at once, so a `start` that tore the dispatcher down is seen. */
  endings: number;
}

type Reason = 'commit' | 'cancel';
export type Outcome = 'handled' | 'unhandled';

export const ctxFor = (run: GestureRun, event: InputEvent, deps: ActionDeps, facts: GestureFacts | undefined): InvocationCtx =>
  buildInvocationCtx(event, deps, run.viewId(), facts, run.toLocal());

export function runOnEnd(gestureId: string, handle: OngoingHandle, endCtx: InvocationCtx, reason: Reason): void {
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
export function endCtxFor(run: GestureRun, event: InputEvent, gestureId: string, facts: GestureFacts | undefined): InvocationCtx {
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
export function endGesture(run: GestureRun, gestureId: string, event: InputEvent, reason: Reason): boolean {
  if (!run.inFlight.handles.has(gestureId)) return false;
  const endCtx = endCtxFor(run, event, gestureId, run.inFlight.recordOf(gestureId)?.facts);
  const handle = run.inFlight.take(gestureId)!;
  runOnEnd(gestureId, handle, endCtx, reason);
  return true;
}

/** End `record`'s drag, whose handle passed it, for the next taker to go on from. */
export function endPassed(run: GestureRun, event: InputEvent, record: GestureRecord, drag: OpenedDrag): PassedOn {
  // A copy: the passing handle's `onEnd` may keep the live trail it is handed.
  const trail = [...(record.facts.points ?? [])];
  endGesture(run, gestureIdFor(event), event, 'cancel');
  return { passed: new Set([...drag.passed, drag.action]), trail };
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
  const ending = run.inFlight.takeAll(keep);
  run.endings++;
  for (const [gestureId, handle] of ending) runOnEnd(gestureId, handle, stubCtx, reason);
}

/** Hand the drag in flight `event`, already on its trail, as a move. `'pass'` when its handle handed it off
 *  (`OngoingHandle.onMove`), for the caller to offer on. */
export function feedMove(run: GestureRun, event: InputEvent & { kind: 'pointermove' | 'pointerup' }): Outcome | 'pass' {
  const { handles, recordOf } = run.inFlight;
  const gestureId = gestureIdFor(event);
  const handle = handles.get(gestureId);
  const record = recordOf(gestureId);
  if (!handle?.onMove) return 'unhandled';
  const said = feed(gestureId, 'onMove', () => handle.onMove!(ctxFor(run, event, {}, record?.facts)));
  // The pass is the drag's that heard the move, not that of one its callback opened in the same slot.
  return said === 'pass' && record?.drag && recordOf(gestureId) === record ? 'pass' : 'handled';
}

/** Whether a key event that carries `reach` reaches the binding that opened `gestureId`, as its press would have. */
const reaches = (run: GestureRun, gestureId: string, reach: KeyReach | undefined): boolean =>
  reach === undefined || (run.inFlight.openedOver(gestureId) ? reach.over : reach.held);

/** What becomes of a press of a key already held in flight, which runs no action: its binding's to take within that
 *  binding's reach, and nobody's here outside it. `undefined` for any other input. */
export function heldAgain(run: GestureRun, event: InputEvent, reach?: KeyReach): Outcome | undefined {
  if (event.kind !== 'keyHeld' || event.phase !== 'down') return undefined;
  const gestureId = gestureIdFor(event);
  if (!run.inFlight.handles.has(gestureId)) return undefined;
  return reaches(run, gestureId, reach) ? 'handled' : 'unhandled';
}

/**
 * Feed `event` to the gesture it continues, but for a pointer's moves and release (`pumpDrag`). `undefined` when it continues
 * none and may start one. A key's release that carries `reach` ends only a
 * gesture whose binding that reach covers, and its repeat is taken only for one.
 */
export function pumpGesture(run: GestureRun, event: InputEvent, reach?: KeyReach): Outcome | undefined {
  const { inFlight } = run;
  const ended = (reason: Reason): Outcome =>
    (endGesture(run, gestureIdFor(event), event, reason) ? 'handled' : 'unhandled');

  if (event.kind === 'keyHeld' && event.phase === 'up') {
    return reaches(run, gestureIdFor(event), reach) ? ended('commit') : 'unhandled';
  }

  // A key-held DOWN for an already-engaged key is a no-op. Autorepeat
  // keydowns would otherwise fire `start()` again — each start pushes an
  // offhand hotkey, only one keyup ever fires onEnd, so the stack would leak.
  if (event.kind === 'keyHeld' && event.phase === 'down') return heldAgain(run, event, reach);

  // A wheel continues no gesture of its own, but one in flight may claim it.
  // The newest first, as with the cursor; one a newer handle's callback ended is skipped.
  if (event.kind === 'wheel') {
    for (const [gestureId, handle] of [...inFlight.handles].reverse()) {
      if (inFlight.handles.get(gestureId) !== handle) continue;
      if (feed(gestureId, 'onWheel', () => handle.onWheel?.(ctxFor(run, event, {}, inFlight.recordOf(gestureId)?.facts))) === true) {
        return 'handled';
      }
    }
    return undefined;
  }

  if (event.kind === 'carry') return pumpCarry(run, event);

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
      const facts = inFlight.recordOf(gestureId)?.facts;
      if (facts) turnFingers(facts, event);
      feed(gestureId, 'onMove', () => handle.onMove?.(ctxFor(run, event, {}, facts)));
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
    feed(gestureId, 'onMove', () => handle.onMove?.(ctxFor(run, event, {}, run.inFlight.recordOf(gestureId)?.facts)));
    return 'handled';
  }
  return endGesture(run, gestureId, event, event.stage === 'drop' ? 'commit' : 'cancel') ? 'handled' : 'unhandled';
}
