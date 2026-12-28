/** A pointer drag's moves and its release, and handing it off when its handle passes a move on (`OngoingHandle.onMove`). */
import { buildDispatchRecord } from './buildDispatchRecord';
import type { DispatcherContext } from './dispatcherApi';
import { gestureIdFor } from './gestureIds';
import { sampleMove, sampleRelease } from './gestureFacts';
import type { GestureSlot } from './inFlightGestures';
import type { PassedOn } from './gestureRecord';
import { endGesture, endPassed, feedMove, type GestureRun, type Outcome } from './gestureRun';
import { clientPoint } from './invocationCtx';
import type { InputEvent } from './matcher';
import { routedAgain, type KeymapRouted } from './keymapRoute';
import { rank, walk, type Attempt } from './walk';

type DragEvent = InputEvent & { kind: 'pointermove' | 'pointerup' };
type Invoking = (event: InputEvent, routed: KeymapRouted, taken: PassedOn) => Attempt;

/** Feed a pointer's move or release to its drag in flight, handing the drag off when its handle passes it. */
export function pumpDrag(
  run: GestureRun, event: DragEvent, ctx: DispatcherContext, invoking: Invoking, engaged: () => ReadonlySet<string>,
): Outcome {
  const { inFlight } = run;
  const gestureId = gestureIdFor(event);
  let slot = inFlight.slotOf(gestureId);
  const record = slot?.by.record;
  if (!slot || !record) return 'unhandled';
  if (event.kind === 'pointermove') {
    sampleMove(record.facts, event);
    const said = feedMove(run, event, slot);
    if (said !== 'pass') return said;
    handOff(run, event, ctx, invoking, engaged);
    return 'handled';
  }
  sampleRelease(record.facts, event);
  if (inFlight.slotOf(gestureId) !== slot) return 'handled';
  if (!event.unseen && inFlight.crossedBy(gestureId, clientPoint(event))) {
    // The drag starts here, so it is moved here before it is released, and may be passed on.
    if (feedMove(run, event, slot) === 'pass') slot = handOff(run, event, ctx, invoking, engaged);
  }
  if (slot) endGesture(run, gestureId, event, 'commit', slot);
  return 'handled';
}

/** Offer the drag `event` moves, whose handle passed it, to the candidates its press had under the keymap pass it was
 *  routed by and the keymap that pass reached, less every action that passed it, and hand the taker `event`. Each pass skips one more action, so this
 *  ends. The record of the taker that kept it, or `null` with none. */
function handOff(
  run: GestureRun,
  event: DragEvent,
  ctx: DispatcherContext,
  invoking: Invoking,
  engaged: () => ReadonlySet<string>,
): GestureSlot | undefined {
  const { inFlight, endings } = run;
  const gestureId = gestureIdFor(event);
  for (let record = inFlight.recordOf(gestureId); record?.drag !== undefined;) {
    const { event: press, routed } = record.drag;
    const taken = endPassed(run, event, record, record.drag);
    // The passing handle's `onEnd` ended every gesture, or opened a drag of its own in this slot, which keeps it: the
    // drag is not passed on.
    if (!taken || run.endings !== endings || inFlight.handles.has(gestureId)) return undefined;
    const invoke = invoking(press, routed, taken);
    const pressCtx = routedAgain(ctx, routed);
    const trace = ctx.trace?.recording() ? ctx.trace : null;
    const r = rank(press, pressCtx, engaged(), trace !== null);
    const walked = walk(r, press, pressCtx, (match, action, deps, params) => (
      taken.passed.has(action.id) ? 'empty-handle' : invoke(match, action, deps, params)
    ), false);
    // The taker's by the set it was handed: a callback may have put another drag in the slot, or passed this one on again.
    const taker = inFlight.slotOf(gestureId);
    const took = taker?.by.record?.drag?.passed === taken.passed;
    // The press ranked again, as a record of its own: which action took the drag, and over which.
    trace?.push(buildDispatchRecord([{ r, walked, ctx: pressCtx }], press, pressCtx, false, walked.stop === 'fired' ? 'handled' : 'unhandled'));
    if (!taker || !took || inFlight.slotOf(gestureId) !== taker) return undefined;
    if (feedMove(run, event, taker) !== 'pass') return taker;
    record = taker.by.record;
  }
  return undefined;
}
