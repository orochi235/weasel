import { clientScaleOf, shownLayoutOf, type ShownElement } from '@weasel-js/gestures';

export { clientScaleOf, type ShownElement };

/** An element's box: client position, and size in its own CSS pixels. */
export interface LayoutBox {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Client pixels per CSS pixel of the element, per axis. */
  scale: { x: number; y: number };
}

/**
 * `el`'s border box in its own CSS pixels — the size layout gave it, which an
 * ancestor transform does not change — at its client position. A canvas or
 * an `<svg>` draws inside its border and padding: map points on one through
 * {@link contentBoxOf}.
 */
export function layoutBoxOf(el: ShownElement): LayoutBox {
  const r = el.getBoundingClientRect();
  const { scale, ...layout } = shownLayoutOf(el, r);
  // A transform that flattens an axis leaves its layout size where layout put it, and a rect that leaves a size out
  // says nothing about it.
  const along = (client: number | undefined, by: number, size: number) =>
    (client !== undefined && by > 0 ? client / by : size);
  return {
    left: r.left, top: r.top, scale,
    width: along(r.width, scale.x, layout.width), height: along(r.height, scale.y, layout.height),
  };
}

const NO_INSET = { left: 0, top: 0, right: 0, bottom: 0 };

/** Border plus padding on each side of `el`, in its CSS px; none for an object that is not an element in a window. */
function insetOf(el: ShownElement): typeof NO_INSET {
  const node = el as Partial<Element>;
  const style = node.nodeType === 1 ? node.ownerDocument?.defaultView?.getComputedStyle?.(node as Element) : undefined;
  if (!style) return NO_INSET;
  const px = (side: string) => (parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0)
    + (parseFloat(style.getPropertyValue(`padding-${side}`)) || 0);
  return { left: px('left'), top: px('top'), right: px('right'), bottom: px('bottom') };
}

/**
 * `el`'s content box, the {@link layoutBoxOf} box inside its border and
 * padding: where a canvas's drawing buffer is stretched across, and an
 * `<svg>`'s viewport. Every canvas↔client mapping measures this box, so a
 * bordered canvas maps the pointer onto the pixel under it.
 *
 * Reads the computed style after the client rect, whose layout flush leaves
 * the style already resolved, so each call costs one style lookup beside the
 * rect it already took.
 */
export function contentBoxOf(el: ShownElement): LayoutBox {
  const box = layoutBoxOf(el);
  const inset = insetOf(el);
  if (inset === NO_INSET) return box;
  const { scale } = box;
  return {
    left: box.left + inset.left * scale.x,
    top: box.top + inset.top * scale.y,
    width: Math.max(0, box.width - inset.left - inset.right),
    height: Math.max(0, box.height - inset.top - inset.bottom),
    scale,
  };
}

/**
 * Convert client coords to element CSS-pixel coords, relative to the corner of
 * its {@link contentBoxOf | content box}, where a canvas draws, dividing out
 * any scale an ancestor transform shows it at. Apps drawing in CSS-pixel space
 * feed the result directly into world math when pan/zoom is identity. With pan/zoom, compose this with your
 * inverse-viewport transform. Null while a transform flattens the canvas, as {@link clientToCanvasRect} answers.
 */
export function clientToCanvas(
  canvas: ShownElement,
  clientX: number,
  clientY: number,
): [number, number] | null {
  return clientToCanvasRect(contentBoxOf(canvas), clientX, clientY);
}

/** The inverse of {@link clientToCanvas}: a point in `canvas`'s content-box CSS pixels as client coords. */
export function canvasToClient(
  canvas: ShownElement,
  x: number,
  y: number,
): [number, number] {
  const { left, top, scale } = contentBoxOf(canvas);
  return [left + x * scale.x, top + y * scale.y];
}

/** What {@link scrolledPlaceOf} reads off a scroller: its box, its border, and how far it is scrolled. */
export interface ShownScroller extends ShownElement {
  scrollLeft: number;
  scrollTop: number;
  clientLeft?: number;
  clientTop?: number;
}

/**
 * Where `el` sits in `scroller`'s scrolled content, in the scroller's own CSS px: the `scrollLeft` and `scrollTop`
 * that would put `el`'s top-left corner at the scroller's top-left, inside its border. An ancestor transform drawing
 * both at another size is divided out, as {@link clientToCanvas} divides it. Null while one flattens the scroller,
 * which leaves nothing on screen to read the place off.
 */
export function scrolledPlaceOf(el: Pick<ShownElement, 'getBoundingClientRect'>, scroller: ShownScroller): { x: number; y: number } | null {
  const r = el.getBoundingClientRect();
  // From the border box's corner: the border comes off below, and a scroller's padding scrolls with its content.
  const at = clientToCanvasRect(layoutBoxOf(scroller), r.left, r.top);
  return at && {
    x: at[0] - (scroller.clientLeft ?? 0) + scroller.scrollLeft,
    y: at[1] - (scroller.clientTop ?? 0) + scroller.scrollTop,
  };
}

/**
 * Box-taking variant of `clientToCanvas`, for a box measured once and read on
 * every move: a {@link LayoutBox} (a canvas's from {@link contentBoxOf}), or
 * any `{ left, top }`. Its `scale`, when it has one, is divided out; a bare
 * `DOMRect` has none and maps unscaled.
 *
 * Null while either scale is 0, as under `scaleX(0)`: no client point maps into a flattened box. Skip a hover or move
 * that has no point; a gesture in progress keeps its last one, and ends there.
 */
export function clientToCanvasRect(
  rect: { left: number; top: number; scale?: { x: number; y: number } },
  clientX: number,
  clientY: number,
): [number, number] | null {
  const { x, y } = rect.scale ?? { x: 1, y: 1 };
  if (!(x > 0 && x < Infinity && y > 0 && y < Infinity)) return null;
  // eslint-disable-next-line no-restricted-syntax -- the one place a client point is taken off a box's corner.
  return [(clientX - rect.left) / x, (clientY - rect.top) / y];
}
