const pans = (overflow: string): boolean => overflow === 'auto' || overflow === 'scroll';

export function scrollsOnTouch(el: Element): boolean {
  const horizontal = el.scrollWidth > el.clientWidth;
  const vertical = el.scrollHeight > el.clientHeight;
  if (!horizontal && !vertical) return false;
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  return !!style && ((horizontal && pans(style.overflowX)) || (vertical && pans(style.overflowY)));
}

export function claimTouchMove(element: Element, held: () => boolean): () => void {
  let identifier: number | undefined;
  const start = (event: Event) => {
    identifier = Array.from((event as TouchEvent).changedTouches).find((touch) => touch.target === element)?.identifier;
  };
  const move = (event: Event) => {
    if (identifier === undefined || !event.cancelable || !held()) return;
    if (Array.from((event as TouchEvent).changedTouches).some((touch) => touch.identifier === identifier)) {
      event.preventDefault();
    }
  };
  // Claim movement after pointerdown accepts the press. Canceling touchstart would suppress taps.
  element.addEventListener('touchstart', start, { once: true, passive: true });
  element.addEventListener('touchmove', move, { passive: false });
  return () => {
    element.removeEventListener('touchstart', start);
    element.removeEventListener('touchmove', move);
  };
}
