import {
  elementMapOf,
  isElement,
  type LinearMap,
  shownLayoutOf,
} from '@weasel-js/gestures';
import { insetOf } from '@weasel-js/routing/internal';

/** A 2D linear map, `[a, b, c, d]`, as gestures' `LinearMap`. */
export type Linear = LinearMap;

export function isFrame(el: Element): el is HTMLIFrameElement {
  return el.localName === 'iframe' || el.localName === 'frame';
}

/** The element above `el` in the composed tree: its parent, or the host of the shadow root it sits in. */
export function composedParent(el: Element): Element | null {
  const parent = el.parentNode;
  // Duck-typed: inside a frame, a parent is that frame's window's Element.
  return isElement(parent) ? parent : ((parent as ShadowRoot | null)?.host ?? null);
}

export { elementMapOf };

/** `el`'s content box in its own px: inside its border and padding. For a frame, where its document's client px
 *  start; for a canvas, what its bitmap is fitted into. */
export function contentOf(
  el: HTMLElement,
  layout: { width: number; height: number } = shownLayoutOf(el),
): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const inset = insetOf(el);
  return {
    x: inset.left,
    y: inset.top,
    width: Math.max(0, layout.width - inset.left - inset.right),
    height: Math.max(0, layout.height - inset.top - inset.bottom),
  };
}

/** Where a point in `frame`'s document's client px is drawn in the client px of the document holding `frame`.
 *  Null where the frame is drawn with no area. */
export function outOfFrame(
  frame: HTMLIFrameElement,
  x: number,
  y: number,
): { x: number; y: number } | null {
  const map = elementMapOf(frame);
  if (!map) return null;
  const { m } = map;
  const offset = contentOf(frame, map);
  const lx = x + offset.x;
  const ly = y + offset.y;
  return { x: m[0] * lx + m[2] * ly + map.left, y: m[1] * lx + m[3] * ly + map.top };
}

/** `frame` and each frame it lies in, innermost first, out to the one `outer` holds. */
export function framesTo(frame: HTMLIFrameElement, outer: Document): HTMLIFrameElement[] {
  const holder =
    frame.ownerDocument === outer ? null : frame.ownerDocument.defaultView?.frameElement;
  return holder && isFrame(holder) ? [frame, ...framesTo(holder, outer)] : [frame];
}
