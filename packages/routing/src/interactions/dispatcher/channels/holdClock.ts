/**
 * The pointer recognizer's clock. Its one timer is the long-press hold, armed
 * inside `press`, and other input routes elsewhere while that press is held:
 * the hold fires on the view its press went down in.
 */
import type { RecognizerClock } from '@weasel-js/gestures';
import { after } from '@weasel-js/registry';
import type { DispatchCore } from '../dispatchCore';
import { inView } from './inView';

export function holdClock(core: Pick<DispatchCore, 'routedView' | 'setRoutedView'>): {
  clock: RecognizerClock;
  /** Run `fn` in the view of the press whose hold is pending, or in the routed one with none. */
  inPressView<T>(fn: () => T): T;
} {
  let holdView: { id: string | null } | null = null;
  return {
    clock: {
      now: () => performance.now(),
      setTimer: (fn, ms) => {
        const view = core.routedView();
        holdView = { id: view };
        return after(ms, () => {
          holdView = null;
          inView(core, view, fn);
        });
      },
      clearTimer: (cancel) => {
        holdView = null;
        (cancel as () => void)();
      },
    },
    inPressView: (fn) => (holdView ? inView(core, holdView.id, fn) : fn()),
  };
}
