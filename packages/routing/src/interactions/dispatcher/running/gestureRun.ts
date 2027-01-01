/** Running a gesture's ongoing handle once it is in flight: feeding it the events that continue it, and ending it. */
import type { GestureBinding } from '../../actions/binding';
import type { ActionDeps, InvocationCtx, OngoingHandle } from '../../actions/invoker';
import type { PressScope } from '../../actions/pressScope';
import type { DispatcherContext, KeyReach } from '../contract/dispatcherApi';
import { measureFingers, type GestureFacts } from './gestureFacts';
import { gestureIdFor, isMultiTouchGestureId } from '../surface/gestureIds';
import type { GestureRecord, OpenedDrag, PassedOn } from './gestureRecord';
import type { GestureSlot, InFlightGestures } from './inFlightGestures';
import { buildInvocationCtx, dragScreenDelta, endingCtx, uiInvocationCtx } from './invocationCtx';
import type { InputEvent } from '../routes/matcher';
import { liveForKeys } from '../routes/ranking';

interface StartingGesture {
  id: string;
  binding: GestureBinding;
  ended: boolean;
  previous: StartingGesture | undefined;
}

/** What one dispatcher's gestures run against. */
export interface GestureRun {
  inFlight: InFlightGestures;
  /** The view the input being handled landed in, so a pump of an in-flight
   *  gesture reports the view it is pinned to. */
  viewId(): string | null | undefined;
  /** The deps and rule context of the view the input being handled was routed to, answered live. */
  scope(): PressScope | undefined;
  /** Whether `'mod'` is Cmd, for the input being handled. */
  apple(): boolean;
  /** The host's client-to-surface mapping, for the input being handled. */
  toLocal(): DispatcherContext['toLocal'];
  /** Advances each time every gesture is ended at once, so a `start` that tore the dispatcher down is seen. */
  endings: number;
  starting: StartingGesture | undefined;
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
export function endGesture(
  run: GestureRun, gestureId: string, event: InputEvent, reason: Reason, slot = run.inFlight.slotOf(gestureId),
): boolean {
  if (!slot || run.inFlight.slotOf(gestureId) !== slot) return false;
  const endCtx = endCtxFor(run, event, gestureId, slot.by.record?.facts);
  const handle = run.inFlight.take(gestureId, slot);
  if (!handle) return false;
  runOnEnd(gestureId, handle, endCtx, reason);
  return true;
}

/** End `record`'s drag, whose handle passed it, for the next taker to go on from. */
export function endPassed(run: GestureRun, event: InputEvent, record: GestureRecord, drag: OpenedDrag): PassedOn | undefined {
  // A copy: the passing handle's `onEnd` may keep the live trail it is handed.
  const trail = [...(record.facts.points ?? [])];
  if (!endGesture(run, gestureIdFor(event), event, 'cancel')) return undefined;
  const { watch } = record.facts;
  return { passed: new Set([...drag.passed, drag.action]), trail, ...(watch ? { watch } : {}) };
}

function multitouchIds(inFlight: InFlightGestures, except?: string): string[] {
  return [...inFlight.handles.keys()].filter((id) => isMultiTouchGestureId(id) && id !== except);
}

/** Gestures the input cancels before it can be ranked against the remaining owners. */
export function endingBeforeRanking(inFlight: InFlightGestures, event: InputEvent): string[] | undefined {
  if (event.kind !== 'multitouch' || event.centroid === undefined || event.end !== undefined) return undefined;
  const id = gestureIdFor(event);
  return inFlight.handles.has(id) ? undefined : multitouchIds(inFlight, id);
}

function endMultiTouch(run: GestureRun, event: InputEvent, reason: Reason, ids = multitouchIds(run.inFlight)): void {
  const ending = ids.map((id) => [id, run.inFlight.slotOf(id)!] as const);
  for (const [id, slot] of ending) endGesture(run, id, event, reason, slot);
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
export function feedMove(
  run: GestureRun, event: InputEvent & { kind: 'pointermove' | 'pointerup' }, slot: GestureSlot,
): Outcome | 'pass' {
  const { slotOf } = run.inFlight;
  const gestureId = gestureIdFor(event);
  if (slotOf(gestureId) !== slot) return 'handled';
  const { handle, by: { record } } = slot;
  const said = feed(gestureId, 'onMove', () => {
    const ctx = handle.onMove ? ctxFor(run, event, {}, record?.facts) : undefined;
    if (record) {
      const delta = ctx ? ctx.drag?.screenDelta : dragScreenDelta(event, record.facts, run.toLocal());
      if (delta) record.facts.screenDelta = delta;
    }
    return ctx && slotOf(gestureId) === slot ? handle.onMove?.(ctx) : undefined;
  });
  if (slotOf(gestureId) !== slot) return 'handled';
  if (!handle.onMove) return 'unhandled';
  return said === 'pass' && record?.drag ? 'pass' : 'handled';
}

/** Whether a key event that carries `reach` reaches the binding that opened `gestureId`, as its press would have. */
const reaches = (run: GestureRun, gestureId: string, reach: KeyReach | undefined): boolean => {
  const binding = run.inFlight.slotOf(gestureId)?.by.binding;
  return binding !== undefined ? liveForKeys(binding, reach) : reach === undefined;
};

/** What becomes of a press of a key already held in flight, which runs no action: its binding's to take within that
 *  binding's reach, and nobody's here outside it. `undefined` for any other input. */
function heldAgain(run: GestureRun, event: InputEvent, reach?: KeyReach): Outcome | undefined {
  if (event.kind !== 'keyHeld' || event.phase !== 'down') return undefined;
  const gestureId = gestureIdFor(event);
  if (!run.inFlight.handles.has(gestureId)) return undefined;
  return reaches(run, gestureId, reach) ? 'handled' : 'unhandled';
}

/**
 * What a dispatch of `event` comes to by the gestures in flight alone, before any binding is ranked, or `undefined`
 * when it goes on to the bindings. Runs nothing, so prediction asks it too, and a wheel answers `undefined`: only
 * a handle's `onWheel` says whether it takes one. A key event that carries `reach` is taken only for a gesture whose
 * binding that reach covers, as its press would have started one.
 */
export function settledInFlight(run: GestureRun, event: InputEvent, reach?: KeyReach): Outcome | undefined {
  const { inFlight } = run;
  const gestureId = gestureIdFor(event);
  const live = inFlight.handles.get(gestureId);
  const taken = live ? 'handled' : undefined;
  switch (event.kind) {
    case 'keyHeld':
      // A press of a key already held is a no-op. Autorepeat keydowns would otherwise fire `start()` again: each
      // start pushes an offhand hotkey, only one keyup ever fires onEnd, so the stack would leak.
      if (event.phase === 'down') return heldAgain(run, event, reach);
      if (!reaches(run, gestureId, reach)) return 'unhandled';
      return taken ?? 'unhandled';
    case 'pointermove':
      return live?.onMove ? 'handled' : 'unhandled';
    case 'pointerup':
    case 'pointercancel':
      return taken ?? 'unhandled';
    case 'carry':
      // A move or a release with none in flight may still be taken by the walk.
      if (event.stage === 'enter') return undefined;
      return taken ?? (event.stage === 'leave' ? 'unhandled' : undefined);
    case 'multitouch':
      // The id carries the finger count the gesture opened with, which the hand has just left, so an end is matched
      // by prefix.
      if (event.end !== undefined) return [...inFlight.handles.keys()].some(isMultiTouchGestureId) ? 'handled' : 'unhandled';
      return event.centroid !== undefined ? taken : undefined;
    default:
      return undefined;
  }
}

function endStarting(run: GestureRun, event: InputEvent, reach: KeyReach | undefined): boolean {
  if (!run.starting) return false;
  const hand = event.kind === 'multitouch' && event.end !== undefined;
  const terminal = hand || event.kind === 'pointerup' || event.kind === 'pointercancel'
    || (event.kind === 'carry' && (event.stage === 'drop' || event.stage === 'leave'))
    || (event.kind === 'keyHeld' && event.phase === 'up');
  if (!terminal) return false;
  const id = gestureIdFor(event);
  let ended = false;
  for (let start: StartingGesture | undefined = run.starting; start; start = start.previous) {
    if (hand ? !isMultiTouchGestureId(start.id) : start.id !== id) continue;
    if (event.kind === 'keyHeld' && !liveForKeys(start.binding, reach)) continue;
    start.ended = ended = true;
  }
  return ended;
}

/**
 * Feed `event` to the gesture it continues, but for a pointer's moves and release (`pumpDrag`). `undefined` when it
 * continues none and may start one. What it comes to is {@link settledInFlight}'s answer, which prediction shares.
 */
export function pumpGesture(run: GestureRun, event: InputEvent, reach?: KeyReach): Outcome | undefined {
  if (event.kind === 'wheel') return claimWheel(run, event);
  const startingEnded = endStarting(run, event, reach);
  const settled = settledInFlight(run, event, reach);
  if (settled === 'handled') pumpSettled(run, event);
  if (startingEnded) return 'handled';
  const ending = settled === undefined ? endingBeforeRanking(run.inFlight, event) : undefined;
  if (ending) endMultiTouch(run, event, 'cancel', ending);
  return settled;
}

/** A wheel continues no gesture of its own, but one in flight may claim it.
 *  The newest first, as with the cursor; one a newer handle's callback ended is skipped. */
function claimWheel(run: GestureRun, event: InputEvent): 'handled' | undefined {
  const { handles, slotOf } = run.inFlight;
  const offered = [...handles.keys()].reverse().map((id) => [id, slotOf(id)!] as const);
  for (const [gestureId, slot] of offered) {
    if (slotOf(gestureId) !== slot || !slot.handle.onWheel) continue;
    const took = feed(gestureId, 'onWheel', () => {
      const ctx = ctxFor(run, event, {}, slot.by.record?.facts);
      return slotOf(gestureId) === slot ? slot.handle.onWheel?.(ctx) : true;
    });
    if (took === true) return 'handled';
  }
  return undefined;
}

/** Feed, or end by, an event a gesture in flight takes ({@link settledInFlight}). */
function pumpSettled(run: GestureRun, event: InputEvent): void {
  const { inFlight } = run;
  const gestureId = gestureIdFor(event);
  const move = (): void => {
    const slot = inFlight.slotOf(gestureId);
    if (!slot?.handle.onMove) return;
    feed(gestureId, 'onMove', () => {
      const ctx = ctxFor(run, event, {}, slot.by.record?.facts);
      if (inFlight.slotOf(gestureId) === slot) slot.handle.onMove?.(ctx);
    });
  };
  switch (event.kind) {
    case 'keyHeld':
      if (event.phase === 'up') endGesture(run, gestureId, event, 'commit');
      return;
    case 'pointerup':
      endGesture(run, gestureId, event, 'commit');
      return;
    case 'pointercancel':
      endGesture(run, gestureId, event, 'cancel');
      return;
    case 'carry':
      if (event.stage === 'move') move();
      else endGesture(run, gestureId, event, event.stage === 'drop' ? 'commit' : 'cancel');
      return;
    case 'multitouch': {
      if (event.end !== undefined) {
        endMultiTouch(run, event, event.end);
        return;
      }
      const facts = inFlight.recordOf(gestureId)?.facts;
      if (facts) measureFingers(facts, event);
      move();
    }
  }
}
