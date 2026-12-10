import { type RefObject, useLayoutEffect, useState } from 'react';

/** How wide, in rem, a `columns="auto"` list has to be at least to set its rows two to a line. */
const TWO_UP_REM = 20;

/**
 * The width two label-and-value pairs need side by side in `list`: two label tracks as wide as its widest one now,
 * two value floors (the widest `min-width` a value cell holds, which a figures cell sets), and three column gaps.
 */
function twoPairWidth(list: HTMLElement): number {
  const style = getComputedStyle(list);
  const tracks = style.gridTemplateColumns.split(' ').map((t) => parseFloat(t) || 0);
  const label = Math.max(tracks[0] ?? 0, tracks.length >= 4 ? (tracks[2] ?? 0) : 0);
  let floor = 0;
  for (const value of Array.from(list.querySelectorAll(':scope > * > dd'))) {
    floor = Math.max(floor, parseFloat(getComputedStyle(value).minWidth) || 0);
  }
  return 2 * (label + floor) + 3 * (parseFloat(style.columnGap) || 0);
}

/**
 * Whether `ref`'s element is at least {@link TWO_UP_REM} wide and as wide as two pairs need, kept current as it
 * resizes; false while `on` is. Measured rather than queried, since a size container's width ignores its content and
 * collapses in a parent sized by its content.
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
      setTwoUp(width >= Math.max(TWO_UP_REM * rem, twoPairWidth(el)));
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
