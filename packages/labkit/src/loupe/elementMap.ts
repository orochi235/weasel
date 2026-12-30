import {
  accumulatedTransformOf,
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

/** How an element's own px map to its document's client px. */
export interface ElementMap {
  /** The linear part. */
  m: Linear;
  /** Where the element's own (0, 0), its border box's top left, is drawn. */
  left: number;
  top: number;
  width: number;
  height: number;
}

/** How `el`'s own px, from its border box's top left, map to its document's client px: its accumulated transform,
 *  with whatever the transforms leave of its drawn size (CSS `zoom`) scaling each axis, and where its top left is
 *  drawn, so a mirrored or turned element is met where it is drawn. Null where the map cannot be undone. */
export function elementMapOf(el: HTMLElement): ElementMap | null {
  const box = el.getBoundingClientRect();
  const { width: w, height: h } = shownLayoutOf(el, box);
  const corners = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ] as const;
  const t = accumulatedTransformOf(el);
  const mapped = (m: Linear) =>
    corners.map(([cx, cy]) => [m[0] * cx + m[2] * cy, m[1] * cx + m[3] * cy]);
  const span = (m: Linear, axis: 0 | 1) => {
    const v = mapped(m).map((p) => p[axis] as number);
    return { min: Math.min(...v), size: Math.max(...v) - Math.min(...v) };
  };
  const rest = [span(t, 0).size, span(t, 1).size].map((size, axis) => {
    const drawn = axis === 0 ? box.width : box.height;
    return size > 0 ? drawn / size : 1;
  }) as [number, number];
  const m: Linear = [t[0] * rest[0], t[1] * rest[1], t[2] * rest[0], t[3] * rest[1]];
  const det = m[0] * m[3] - m[1] * m[2];
  if (det === 0 || !Number.isFinite(det)) return null;
  // The box's top left is where the transformed border box reaches least on each axis.
  return { m, left: box.left - span(m, 0).min, top: box.top - span(m, 1).min, width: w, height: h };
}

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
