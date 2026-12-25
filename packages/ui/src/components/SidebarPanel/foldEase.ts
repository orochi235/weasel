import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { createTarget, type Target } from '@weasel-js/animator';
import { prefersReducedMotion, useLatest } from '@weasel-js/react';

/** One fold or unfold for an animator to run: how far open the panel stands, and the end it is going to. */
export interface FoldMove {
  /** 1 open, 0 folded. It is the same target on every fold of one panel, so a second mid-way adds to the first or
   *  interrupts it as its options say. */
  target: Target<number>;
  to: 0 | 1;
}

/** Starts a fold's animation, such as `(fold) => animator.tween({ ...fold, ms: 200 })`. One that starts none folds at
 *  once. */
export type EaseFold = (fold: FoldMove) => void;

/** How far open the panel stands, as its stylesheet reads it: a number, and the share of a row's height. */
const OPEN = '--_fold-open';
const ROW = '--_fold-row';
/** The panel's height folded, which a filling one gives up its share of the column down to. */
const SHUT = '--_fold-shut';

function write(el: HTMLElement, open: number): void {
  const held = Math.min(1, Math.max(0, open));
  el.style.setProperty(OPEN, String(held));
  el.style.setProperty(ROW, `${held}fr`);
}

/**
 * Runs each change of `folded` as `ease` animates it, over the panel at `root` whose body sits in `clip`. Answers
 * whether one is running, during which the panel draws its body whichever way it goes. With no `ease`, or for a reader
 * who asked for less motion, a fold is over at once. An animation stopped part way ends the fold where `folded` says.
 */
export function useFoldEase(folded: boolean, ease: EaseFold | undefined, root: RefObject<HTMLElement | null>, clip: RefObject<HTMLElement | null>): boolean {
  const [was, setWas] = useState(folded);
  const [easing, setEasing] = useState(false);
  // As it renders, so the body is never dropped between the fold and the effect that starts it.
  if (was !== folded) {
    setWas(folded);
    setEasing(ease !== undefined && !prefersReducedMotion());
  }

  const end = useLatest(folded ? 0 : 1);
  const open = useRef(folded ? 0 : 1);
  const [{ target, settle }] = useState(() => {
    const settle = (): void => {
      open.current = end.current;
      for (const name of [OPEN, ROW, SHUT]) root.current?.style.removeProperty(name);
      setEasing(false);
    };
    const made: Target<number> = createTarget({
      get: () => open.current,
      set: (v) => { open.current = v; },
      show: (v) => {
        if (root.current) write(root.current, v);
        // Once the frame is over: an animation interrupting the last one starts right after it stops.
        if (!made.active) queueMicrotask(() => { if (!made.active) settle(); });
      },
    });
    return { target: made, settle };
  });

  const latestEase = useLatest(ease);
  const ran = useRef(folded);
  useLayoutEffect(() => {
    if (ran.current === folded) return;
    ran.current = folded;
    const el = root.current;
    if (easing && el) {
      const from = target.read();
      write(el, 0);
      el.style.setProperty(SHUT, `${el.offsetHeight - (clip.current?.offsetHeight ?? 0)}px`);
      write(el, from);
      const to = folded ? 0 : 1;
      latestEase.current?.({ target, to });
      // An animation commits its destination as it starts, so a committed value short of the new end means `ease`
      // started none, though the one it reverses may still be running: that fold is over at once.
      if (open.current !== to) {
        open.current = to;
        target.stop({ commit: false });
        settle();
        return;
      }
    }
    if (!target.active) settle();
  }, [folded, easing, target, root, clip, latestEase, settle]);
  useEffect(() => () => target.stop({ commit: false }), [target]);

  return easing;
}
