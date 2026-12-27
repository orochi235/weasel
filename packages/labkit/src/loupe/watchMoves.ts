import { watchElementMove } from '@weasel-js/react';
import { observeLater } from '../surface/observeLater';
import { shadowRootsAbove } from '../surface/shadowScrolls';

/** Where `el` is drawn and how big, as a key two of which compare equal for the same box. */
function boxKeyOf(el: Element): string {
  const { left, top, width, height } = el.getBoundingClientRect();
  return `${left},${top},${width},${height}`;
}

/** Each shadow root `el` is drawn in, by its own tree or through a slot. */
export const rootsAround = (el: Element): ShadowRoot[] => [...shadowRootsAbove(el)];

/**
 * Calls `onMoved` whenever `el` may be drawn elsewhere in its window, or at another size, with nothing rendered: a
 * scroll anywhere in the page, one in a shadow tree around `el` included, the window resizing, `el` resizing, and a
 * layout shift that only moves it, as a toolbar collapsing above it does. Returns the detach.
 */
export function watchMoves(el: Element, onMoved: () => void): () => void {
  const view = el.ownerDocument.defaultView ?? window;
  // A scroll inside a shadow tree does not compose out to the window.
  const scrolled: EventTarget[] = [view, ...rootsAround(el)];
  for (const target of scrolled)
    target.addEventListener('scroll', onMoved, { capture: true, passive: true });
  view.addEventListener('resize', onMoved);
  // A splitter or a collapsing sidebar resizes `el` with no window event.
  const measured = boxKeyOf(el);
  let first = true;
  const resized =
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          // The first callback reports the size when observing began, which may already differ from the one the
          // caller last measured.
          if (!first || boxKeyOf(el) !== measured) onMoved();
          first = false;
        });
  const unobserve = resized ? observeLater(resized, el) : null;
  const unwatchShift = watchElementMove(el, onMoved);
  return () => {
    unwatchShift();
    for (const target of scrolled) target.removeEventListener('scroll', onMoved, { capture: true });
    view.removeEventListener('resize', onMoved);
    unobserve?.();
    resized?.disconnect();
  };
}
