import { useCallback, useLayoutEffect, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

/**
 * Entry and exit states for an overlay drawn by ui itself rather than by a React Aria component, with the same
 * contract as React Aria's own (which it does not export): a `data-entering` or `data-exiting` style held until
 * every CSS animation or transition it started on the element has finished.
 */

/** True once `ready`, until the entry animation that starts then is done. */
export function useEnterAnimation(ref: RefObject<HTMLElement | null>, ready = true): boolean {
  const [phase, setPhase] = useState<'waiting' | 'entering' | 'entered'>('waiting');
  // A transition started before `ready` (while the overlay was still unplaced) would run from the wrong place, so
  // it is canceled before the entry styles apply, a render ahead of them, and theirs run.
  useLayoutEffect(() => {
    if (phase !== 'waiting' || !ready) return;
    const el = ref.current;
    if (el && 'getAnimations' in el) {
      for (const animation of el.getAnimations()) if (animation instanceof CSSTransition) animation.cancel();
    }
    setPhase('entering');
  }, [ref, ready, phase]);
  const active = phase === 'entering' && ready;
  useAnimationEnd(ref, active, useCallback(() => setPhase('entered'), []));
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
