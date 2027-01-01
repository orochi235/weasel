import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { after } from '@weasel-js/registry';

/**
 * Entry and exit states for an overlay drawn by ui itself rather than by a React Aria component, with the same
 * contract as React Aria's own (which it does not export): a `data-entering` or `data-exiting` style held until
 * every CSS animation or transition it started on the element has finished.
 */

/** True from mount until `ready` and the entry animation it starts are done. */
export function useEnterAnimation(ref: RefObject<HTMLElement | null>, ready = true): boolean {
  const [entering, setEntering] = useState(true);
  const active = entering && ready;
  const prior = useRef<WeakSet<Animation>>(undefined);
  // A transition started before `ready` (while the overlay was still unplaced) would run from the wrong place. Those
  // are read with `data-entering` lifted, so the transitions the entry styles start are left to run.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!entering || !el) return;
    if (!ready) {
      prior.current = endingAnimations(el);
      return;
    }
    const Transition = el.ownerDocument.defaultView?.CSSTransition;
    const mark = el.getAttribute('data-entering');
    if (mark !== null) el.removeAttribute('data-entering');
    prior.current ??= endingAnimations(el);
    if (Transition) {
      for (const animation of animationsOf(el)) if (animation instanceof Transition) animation.cancel();
    }
    if (mark !== null) el.setAttribute('data-entering', mark);
  }, [ref, entering, ready]);
  useAnimationEnd(ref, active, useCallback(() => setEntering(false), []), prior);
  return active;
}

/** Holds an overlay through the finite animations started by its exit styles. */
export function useExitAnimation(ref: RefObject<HTMLElement | null>, open: boolean) {
  const [state, setState] = useState(open ? 'open' : 'closed');
  const beforeExit = useRef<WeakSet<Animation>>(undefined);
  if (state !== 'open' && open) setState('open');
  const exiting = !open && state === 'exiting';
  useLayoutEffect(() => {
    if (open || state !== 'open') return;
    beforeExit.current = endingAnimations(ref.current);
    // The DOM snapshot must precede exit styles, and both commits must happen before paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState('exiting');
  }, [open, ref, state]);
  useAnimationEnd(ref, exiting, useCallback(() => setState((s) => (s === 'exiting' ? 'closed' : s)), []), beforeExit);
  return { exiting, mounted: open || state !== 'closed' };
}

const animationsOf = (el: HTMLElement | null): Animation[] => el?.getAnimations?.() ?? [];

function useAnimationEnd(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onEnd: () => void,
  prior?: RefObject<WeakSet<Animation> | undefined>,
): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const animations = animationsOf(el).filter((animation) => !prior?.current?.has(animation) && ends(animation));
    if (animations.length === 0) {
      onEnd();
      return;
    }
    return waitForAnimations(animations, onEnd);
  }, [ref, active, onEnd, prior]);
}

/** Whether `animation` will finish by itself: running, and not repeating forever, as a spinner's does. */
const ends = (animation: Animation): boolean =>
  animation.playState === 'running' && animation.playbackRate !== 0 && Number.isFinite(endTime(animation));

const endingAnimations = (el: HTMLElement | null): WeakSet<Animation> => new WeakSet(animationsOf(el).filter(ends));

const endTime = (animation: Animation): number => Number(animation.effect?.getComputedTiming().endTime ?? 0);

function waitForAnimations(animations: Animation[], onEnd: () => void): () => void {
  const pending = new Set(animations);
  let canceled = false;
  let cancelTimer: (() => void) | undefined;
  const finish = () => {
    if (canceled) return;
    canceled = true;
    cancelTimer?.();
    flushSync(onEnd);
  };
  const schedule = () => {
    let remaining = 0;
    for (const animation of pending) {
      if (!ends(animation)) {
        pending.delete(animation);
        continue;
      }
      const rate = animation.playbackRate ?? 1;
      const current = Number(animation.currentTime ?? (rate < 0 ? endTime(animation) : 0));
      remaining = Math.max(remaining, (rate < 0 ? current : endTime(animation) - current) / Math.abs(rate));
    }
    if (pending.size === 0) finish();
    else cancelTimer = after(Math.max(16, remaining), schedule);
  };
  for (const animation of animations) {
    const settled = () => {
      pending.delete(animation);
      if (pending.size === 0) finish();
    };
    void animation.finished.then(settled, settled);
  }
  schedule();
  return () => {
    canceled = true;
    cancelTimer?.();
    pending.clear();
  };
}
