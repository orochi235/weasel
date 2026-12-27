/** Scrolls `scroller` to `to` at once, on both axes together, whatever `scroll-behavior` its stylesheet gives it. */
export function standAt(scroller: Element, { left, top }: { left: number; top: number }): void {
  if (scroller.scrollLeft === left && scroller.scrollTop === top) return;
  scroller.scrollTo({ left, top, behavior: 'instant' });
}
