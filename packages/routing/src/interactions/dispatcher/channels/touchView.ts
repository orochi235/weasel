/**
 * The view a multitouch gesture runs on: the one its fingers were routed to when it opened, though
 * its fingers may each be pinned to another.
 */
import type { DispatchCore, SavedRoute } from '../dispatchCore';
import type { Dispatcher } from '../dispatcherApi';
import { isMultiTouchGestureId, multiTouchGestureId } from '../gestureIds';
import type { InputEvent } from '../matcher';

type Core = Pick<DispatchCore, 'dispatch' | 'dispatcherNow' | 'routedView' | 'setRoutedView' | 'saveRoute' | 'restoreRoute'>;

const holdsTouch = (d: Dispatcher): boolean => [...d.inFlight().keys()].some(isMultiTouchGestureId);

export function touchView(core: Core) {
  /** The gesture's view, or `undefined` with none open. */
  let view: SavedRoute | undefined;
  /** Whether the gesture has ended: only the tap that may follow its end still runs on its view. */
  let ended = false;
  /** Run `fn` routed to the gesture's view if one is open, `closed` when that view has closed since. */
  const within = <T,>(fn: (closed: boolean) => T): T => {
    if (view === undefined) return fn(false);
    const routed = core.routedView();
    const closed = !core.restoreRoute(view);
    try { return fn(closed); } finally { core.setRoutedView(routed); }
  };
  return {
    within,
    dispatch(ev: InputEvent): 'handled' | 'unhandled' {
      if (ev.kind !== 'multitouch' && ev.kind !== 'multitouchtap') return core.dispatch(ev);
      const end = ev.kind === 'multitouch' && 'end' in ev && ev.end !== undefined;
      if (ev.kind === 'multitouch' && !end && (view === undefined || ended)) {
        view = core.saveRoute();
        ended = false;
      }
      const on = view?.dispatcher;
      // Only a handle it still holds is told of a gesture whose view has closed: no other view saw it open.
      const result = within((closed) => {
        if (!closed) return core.dispatch(ev);
        return on !== undefined && holdsTouch(on) ? core.dispatch(ev, on) : 'unhandled';
      });
      if (ev.kind === 'multitouchtap') view = undefined;
      else if (end && ev.fingers <= 2) ended = true;
      return result;
    },
    inFlight: (fingers: number): boolean => (view?.dispatcher ?? core.dispatcherNow()).inFlight().has(multiTouchGestureId(fingers)),
    /** A pointer went down: past an ended gesture no tap can follow, so a gesture it opens is pinned where it lands, its
     *  opening centroid included. */
    pressed(): void {
      if (!ended) return;
      view = undefined;
      ended = false;
    },
  };
}
