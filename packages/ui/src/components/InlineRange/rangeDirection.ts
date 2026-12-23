import { useLayoutEffect, useRef, type RefObject } from 'react';

const START = '--wzl-range-start';
const END = '--wzl-range-end';

/**
 * Sets the sides the fill and the marks start and end on, where the computed `direction` the native thumb follows
 * differs from the `dir` attribute the stylesheet's `:dir(rtl)` reads: a `direction: rtl` from CSS, or `ltr` inside
 * `dir="rtl"`. Elsewhere it leaves them to the stylesheet. Read after each render, so a CSS direction change with no
 * render is picked up at the next one.
 */
export function useRangeDirection(range: RefObject<HTMLInputElement | null>): void {
  const set = useRef(false);
  useLayoutEffect(() => {
    const el = range.current;
    if (el === null) return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    if (rtl === el.matches(':dir(rtl)')) {
      if (!set.current) return;
      el.style.removeProperty(START);
      el.style.removeProperty(END);
      set.current = false;
      return;
    }
    el.style.setProperty(START, rtl ? 'right' : 'left');
    el.style.setProperty(END, rtl ? 'left' : 'right');
    set.current = true;
  });
}
