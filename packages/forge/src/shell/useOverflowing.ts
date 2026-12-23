import { useLayoutEffect, useState } from 'react';
import { watchContent } from '../watchContent';

const overflows = (el: HTMLElement) => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth;

/** Whether `el` currently has more content than it shows, rechecked as it or any child resizes and as anything inside
 *  it changes. */
export function useOverflowing(el: HTMLElement | null): boolean {
  // Kept with the element it measured, so it answers for no other element, null included.
  const [measured, setMeasured] = useState<{ el: HTMLElement | null; overflowing: boolean }>({ el: null, overflowing: false });
  useLayoutEffect(() => {
    if (!el) return;
    const check = () => {
      const overflowing = overflows(el);
      setMeasured((prev) => (prev.el === el && prev.overflowing === overflowing ? prev : { el, overflowing }));
    };
    const unwatch = watchContent(el, check);
    check();
    return unwatch;
  }, [el]);
  return measured.el === el && measured.overflowing;
}
