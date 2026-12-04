import { type RefObject, useLayoutEffect, useState } from 'react';

/** How wide, in rem, a `columns="auto"` list has to be to set its rows two to a line. */
const TWO_UP_REM = 20;

/**
 * Whether `ref`'s element is at least {@link TWO_UP_REM} wide, kept current as it resizes; false while `on` is.
 * Measured rather than queried, since a size container's width ignores its content and collapses in a parent
 * sized by its content.
 */
export function useTwoUp(ref: RefObject<HTMLElement | null>, on: boolean): boolean {
  const [twoUp, setTwoUp] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!on || !el || typeof ResizeObserver === 'undefined') {
      setTwoUp(false);
      return;
    }
    const measure = (width: number) => {
      const rem = parseFloat(getComputedStyle(el.ownerDocument.documentElement).fontSize) || 16;
      setTwoUp(width >= TWO_UP_REM * rem);
    };
    measure(el.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) measure(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, on]);
  return twoUp;
}
