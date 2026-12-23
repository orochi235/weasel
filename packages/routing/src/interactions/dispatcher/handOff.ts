/** Handing a drag off: what the dispatcher does when an in-flight drag's handle passes it on (`OngoingHandle.onMove`). */
import { buildDispatchRecord } from './buildDispatchRecord';
import type { DispatcherContext } from './dispatcherApi';
import { gestureIdFor } from './gestureIds';
import type { PassedOn } from './gestureRecord';
import { endPassed, feedMove, type GestureRun } from './gestureRun';
import type { InputEvent } from './matcher';
import { routedAgain, type KeymapRouted } from './keymapRoute';
import { rank, walk, type Attempt } from './walk';

/** Offer the drag `event` moves, whose handle passed it, to the candidates its press had under the keymap pass it was
 *  routed by and the keymap that pass reached, less every action that passed it, and hand the taker `event`. Each pass skips one more action, so this
 *  ends. */
export function handOff(
  run: GestureRun,
  event: InputEvent & { kind: 'pointermove' },
  ctx: DispatcherContext,
  invoking: (event: InputEvent, routed: KeymapRouted, taken: PassedOn) => Attempt,
  engaged: () => ReadonlySet<string>,
): 'handled' {
  const { inFlight, endings } = run;
  const gestureId = gestureIdFor(event);
  for (let record = inFlight.recordOf(gestureId); record?.drag !== undefined;) {
    const { event: press, routed } = record.drag;
    const taken = endPassed(run, event, record, record.drag);
    // The passing handle's `onEnd` ended every gesture, or opened a drag of its own in this slot, which keeps it: the
    // drag is not passed on.
    if (run.endings !== endings || inFlight.handles.has(gestureId)) break;
    const invoke = invoking(press, routed, taken);
    const pressCtx = routedAgain(ctx, routed);
    const trace = ctx.trace?.recording() ? ctx.trace : null;
    const r = rank(press, pressCtx, engaged(), trace !== null);
    const walked = walk(r, press, pressCtx, (match, action, deps, params) => (
      taken.passed.has(action.id) ? 'empty-handle' : invoke(match, action, deps, params)
    ), false);
    // The taker's by the set it was handed: a callback may have put another drag in the slot, or passed this one on again.
    const taker = inFlight.recordOf(gestureId);
    const took = taker?.drag?.passed === taken.passed;
    // The press ranked again, as a record of its own: which action took the drag, and over which.
    trace?.push(buildDispatchRecord([{ r, walked }], press, pressCtx, false, walked.stop === 'fired' ? 'handled' : 'unhandled'));
    if (!took || inFlight.recordOf(gestureId) !== taker || feedMove(run, event) !== 'pass') break;
    record = taker;
  }
  return 'handled';
}
