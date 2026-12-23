/**
 * The pointer recognizer's clock. Its one timer is the long-press hold, armed
 * inside `press`, and other input routes elsewhere while that press is held:
 * the hold fires on the view its press went down in, or on none once that view has closed.
 */
import type { RecognizerClock } from '@weasel-js/gestures';
import { after } from '@weasel-js/registry';
import type { DispatchCore, SavedRoute } from '../dispatchCore';
import { inSavedView } from './inView';

export function holdClock(core: Pick<DispatchCore, 'routedView' | 'setRoutedView' | 'saveRoute' | 'restoreRoute'>): {
  clock: RecognizerClock;
  /** Run `fn`, which fires a hold still pending, routed to the view its press went down in, or in the routed one with
   *  none pending. */
  inPressView<T>(fn: () => T): T;
  /** Whether a hold is firing whose view has closed, so what it dispatches goes nowhere. */
  viewClosed(): boolean;
} {
  let holdView: SavedRoute | null = null;
  let closed = false;
  const within = <T,>(view: SavedRoute | null, fn: () => T): T => {
    if (view === null) return fn();
    return inSavedView(core, view, (gone) => {
      closed = gone;
      try { return fn(); } finally { closed = false; }
    });
  };
  return {
    clock: {
      now: () => performance.now(),
      setTimer: (fn, ms) => {
        const view = core.saveRoute();
        holdView = view;
        return after(ms, () => {
          holdView = null;
          within(view, fn);
        });
      },
      clearTimer: (cancel) => {
        holdView = null;
        (cancel as () => void)();
      },
    },
    inPressView: (fn) => within(holdView, fn),
    viewClosed: () => closed,
  };
}
