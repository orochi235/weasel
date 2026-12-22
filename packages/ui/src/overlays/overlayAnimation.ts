import { useCallback, useLayoutEffect, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

/**
 * Entry and exit states for an overlay drawn by ui itself rather than by a React Aria component, with the same
 * contract as React Aria's own (which it does not export): a `data-entering` or `data-exiting` style held until
 * every CSS animation or transition it started on the element has finished.
 */

/** True from mount until `ready` and the entry animation it starts are done. */
export function useEnterAnimation(ref: RefObject<HTMLElement | null>, ready = true): boolean {
  const [entering, setEntering] = useState(true);
  const active = entering && ready;
  // A transition started before `ready` (while the overlay was still unplaced) would run from the wrong place. Those
  // are read with `data-entering` lifted, so the transitions the entry styles start are left to run.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el || !('getAnimations' in el)) return;
    const Transition = el.ownerDocument.defaultView?.CSSTransition;
    if (!Transition) return;
    const mark = el.getAttribute('data-entering');
    if (mark !== null) el.removeAttribute('data-entering');
    for (const animation of el.getAnimations()) if (animation instanceof Transition) animation.cancel();
    if (mark !== null) el.setAttribute('data-entering', mark);
  }, [ref, active]);
  useAnimationEnd(ref, active, useCallback(() => setEntering(false), []));
  return active;
}

/** True from when `open` turns false until the exit animation it starts is done; the overlay stays mounted while it is. */
export function useExitAnimation(ref: RefObject<HTMLElement | null>, open: boolean): boolean {
  const [state, setState] = useState<'open' | 'exiting' | 'closed'>(open ? 'open' : 'closed');
  if (state === 'open' && !open) setState('exiting');
  else if (state !== 'open' && open) setState('open');
  const exiting = state === 'exiting';
  useAnimationEnd(ref, exiting, useCallback(() => setState((s) => (s === 'exiting' ? 'closed' : s)), []));
  return exiting;
}

function useAnimationEnd(ref: RefObject<HTMLElement | null>, active: boolean, onEnd: () => void): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    // jsdom's elements have no `getAnimations`.
    const animations = 'getAnimations' in el ? el.getAnimations().filter(ends) : [];
    if (animations.length === 0) {
      onEnd();
      return;
    }
    let canceled = false;
    void Promise.allSettled(animations.map((a) => a.finished)).then(() => {
      if (!canceled) flushSync(onEnd);
    });
    return () => {
      canceled = true;
    };
  }, [ref, active, onEnd]);
}

/** Whether `animation` will finish by itself: running, and not repeating forever, as a spinner's does. */
const ends = (animation: Animation): boolean =>
  animation.playState === 'running' && Number.isFinite(Number(animation.effect?.getComputedTiming().endTime ?? 0));
