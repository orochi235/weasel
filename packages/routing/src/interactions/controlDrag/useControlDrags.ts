import { useEffect, useLayoutEffect, useReducer, useRef, useState, type RefObject } from 'react';
import { useKitSettings, useLatest } from '@weasel-js/react';
import type { ControlDrag } from './controlDrag';
import { createControlDragInput, type ControlDragPress } from './controlDragInput';

/**
 * Starts a drag on a root's behalf from a press a handler heard, wherever it landed: offers it to `drags`, or to the
 * root's own when absent, and answers whether one began. The drag is the root's from there on, as one heard on it is.
 * False too with no root, for a press that is not primary, and for one a drag inside the root has already taken.
 */
export type StartControlDrag = (press: ControlDragPress, drags?: readonly ControlDrag[]) => boolean;

/**
 * The pointer drags a control takes on `root`, as actions on a dispatcher of its own that hears presses and nothing
 * else, with no provider above. Each primary press is offered to `drags` in order, those with `phase: 'capture'` first, under any modifiers, and the first
 * whose `begin` answers a run has the pointer until it ends: at the release, or canceled by Escape, a lost pointer, a
 * window blur, an unmount, or the run's own `live`. A press none of them takes is left alone, its click and the drags
 * of whatever is around `root` included.
 *
 * The function answered starts one from a handler the caller places instead, and is the same for the hook's life. A root
 * whose every drag is started that way is given no `drags`, and listens to nothing.
 *
 * Call it below the hooks holding what its runs drive, so `live` is asked once they have taken in each render.
 */
export function useControlDrags(root: RefObject<HTMLElement | null>, drags: readonly ControlDrag[]): StartControlDrag {
  const latest = useLatest({ drags, root, kitSettings: useKitSettings() });
  const [input] = useState(() => createControlDragInput({
    drags: () => latest.current.drags,
    kitSettings: () => latest.current.kitSettings,
  }));
  // A layout effect, before a paint shows a drag over what it can no longer change.
  useLayoutEffect(() => { input.check(); });
  // Not a layout effect: a parent's ref is attached only after its children's have run.
  useEffect(() => { input.listenOn(root.current); });
  // Set by the layout teardown, and cleared by the passive one: still set when the layout effect runs again, the
  // passive effects were left standing, as a Suspense boundary that hid this and shows it again leaves them, so
  // nothing would listen until this component rendered for its own reasons. A render of its own now has the passive
  // effect attach, once refs are set. StrictMode's rehearsal tears both down, so a first mount renders no extra time.
  const hidden = useRef(false);
  const [, reveal] = useReducer((n: number) => n + 1, 0);
  useEffect(() => () => { hidden.current = false; }, [input]);
  useLayoutEffect(() => {
    if (hidden.current) {
      hidden.current = false;
      reveal();
    }
    return () => {
      hidden.current = true;
      input.listenOn(null);
    };
  }, [input]);
  const [start] = useState((): StartControlDrag => (press, own) => {
    // The root may have been attached, or replaced, by a render that was not this component's.
    input.listenOn(latest.current.root.current);
    return input.start(press, own ?? latest.current.drags);
  });
  return start;
}
