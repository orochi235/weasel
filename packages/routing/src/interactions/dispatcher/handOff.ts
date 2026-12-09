/** Handing a drag off: what the dispatcher does when an in-flight drag's handle passes it on (`OngoingHandle.onMove`). */
import { buildDispatchRecord } from './buildDispatchRecord';
import type { DispatcherContext } from './dispatcherApi';
import { gestureIdFor } from './gestureIds';
import { endPassed, notePassed, pumpGesture, type GestureRun } from './gestureRun';
import type { InputEvent } from './matcher';
import { routedAgain, type KeymapRouted } from './keymapRoute';
import { rank, walk, type Attempt } from './walk';

/** Offer the drag `event` moves, whose handle passed it, to the candidates its press had under the keymap pass it was
 *  routed by and the keymap that pass reached, less every action that passed it, and hand the taker `event`. Each pass skips one more action, so this
 *  ends. */
export function handOff(
  run: GestureRun,
  event: InputEvent,
  ctx: DispatcherContext,
  invoking: (event: InputEvent, routed: KeymapRouted) => Attempt,
  engaged: () => ReadonlySet<string>,
): 'handled' {
  for (let endings = run.endings, passed = endPassed(run, event); passed !== null; passed = endPassed(run, event)) {
    // The passing handle's `onEnd` ended every gesture, or opened a drag of its own in this slot, which keeps it: the
    // drag is not passed on.
    if (run.endings !== endings || run.inFlight.handles.has(gestureIdFor(event))) break;
    const { event: press, skip, routed } = passed;
    const invoke = invoking(press, routed);
    const pressCtx = routedAgain(ctx, routed);
    const trace = ctx.trace?.recording() ? ctx.trace : null;
    const r = rank(press, pressCtx, engaged(), trace !== null);
    const walked = walk(r, press, pressCtx, (match, action, deps, params) => (
      skip.has(action.id) ? 'empty-handle' : invoke(match, action, deps, params)
    ), false);
    // The press ranked again, as a record of its own: which action took the drag, and over which.
    trace?.push(buildDispatchRecord([{ r, walked }], press, pressCtx, false, walked.stop === 'fired' ? 'handled' : 'unhandled'));
    notePassed(run, event, passed);
    if (pumpGesture(run, event) !== 'pass') break;
  }
  return 'handled';
}
