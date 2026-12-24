import { wheelPixels } from '@weasel-js/ui-input';
import { type RefObject, useContext, useEffect } from 'react';
import { CameraWheelContext } from '../canvas/CameraWheelContext';

function pixelDelta(e: WheelEvent, el: Element): { x: number; y: number } {
  const px = wheelPixels(e, { x: el.clientWidth, y: el.clientHeight });
  // A mouse without a horizontal wheel sends shift+wheel as vertical; the page scrolls sideways for it.
  return e.shiftKey && e.deltaX === 0 ? { x: px.y, y: 0 } : px;
}

function scrolls(el: Element, axis: 'x' | 'y', delta: number): boolean {
  if (delta === 0) return false;
  const style = getComputedStyle(el);
  const overflow = style[axis === 'x' ? 'overflowX' : 'overflowY'];
  if (overflow !== 'auto' && overflow !== 'scroll') return false;
  const at = axis === 'x' ? el.scrollLeft : el.scrollTop;
  const extent = axis === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
  // Right to left, a scroller starts at 0 on the right and runs negative to the left.
  const [min, max] = axis === 'x' && style.direction === 'rtl' ? [-extent, 0] : [0, extent];
  // The offset can be fractional while the extents are whole pixels, so less than a pixel left is at the end.
  return delta < 0 ? at >= min + 1 : at <= max - 1;
}

/** The deepest element of `el`'s subtree whose box holds the point, by geometry alone: hit testing skips a subtree
 *  with `pointer-events: none`, which a target can wear while it still shows nothing. Later siblings paint on top. */
function deepestAt(el: Element, x: number, y: number): Element {
  for (const child of Array.from(el.children).reverse()) {
    const r = child.getBoundingClientRect();
    if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return deepestAt(child, x, y);
  }
  return el;
}

/**
 * Scrolls what a wheel over `box` would have scrolled had `box` not been in the way: the nearest element under the
 * pointer, inside `target`, that can scroll that way, then its ancestors. Returns whether anything scrolled.
 */
export function scrollUnder(e: WheelEvent, box: Element, target: Element): boolean {
  const doc = target.ownerDocument;
  const under =
    typeof doc.elementsFromPoint === 'function'
      ? doc.elementsFromPoint(e.clientX, e.clientY).find((el) => el !== box && target.contains(el))
      : undefined;
  for (
    let el: Element | null = under ?? deepestAt(target, e.clientX, e.clientY);
    el;
    el = el.parentElement
  ) {
    const d = pixelDelta(e, el);
    const x = scrolls(el, 'x', d.x);
    const y = scrolls(el, 'y', d.y);
    if (!x && !y) continue;
    if (x) el.scrollLeft += d.x;
    if (y) el.scrollTop += d.y;
    return true;
  }
  return false;
}

/**
 * Hands a wheel over a target's input box on. The box is portalled out of whatever the picture sits in, so a wheel
 * over it reaches neither the camera around or under it nor a scroller in the target by itself: it goes to that camera first
 * and scrolls what is under the box if the camera leaves it unclaimed.
 */
export function useWheelHandOff(
  input: HTMLElement | null,
  target: RefObject<HTMLElement | null>,
): void {
  const cameras = useContext(CameraWheelContext);
  useEffect(() => {
    if (!input) return;
    const wheel = (e: WheelEvent): void => {
      const el = target.current;
      if (!el) return;
      cameras?.forward(e, el);
      if (e.defaultPrevented) return;
      if (scrollUnder(e, input, el)) e.preventDefault();
    };
    input.addEventListener('wheel', wheel, { passive: false });
    return () => input.removeEventListener('wheel', wheel);
  }, [input, cameras, target]);
}
