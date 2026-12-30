import { clientScaleOf, shownLayoutOf, type ShownElement } from '@weasel-js/gestures';

export { clientScaleOf, type ShownElement };

/** An element's box: where its own (0, 0) is drawn, and its size in its own CSS pixels. */
export interface LayoutBox {
  /** The client point the element's own (0, 0) is drawn at: its box's top left, or its right edge on an axis a
   *  reflection runs backward. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Client pixels per CSS pixel of the element, per axis: negative on an axis a reflection runs backward, so a
   *  size scales by its absolute value. */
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
    (client !== undefined && by !== 0 ? client / Math.abs(by) : size);
  // Under a reflection the element's own (0, 0) is drawn at the far edge of its box.
  return {
    left: scale.x < 0 ? r.left + (r.width ?? 0) : r.left,
    top: scale.y < 0 ? r.top + (r.height ?? 0) : r.top,
    scale,
    width: along(r.width, scale.x, layout.width), height: along(r.height, scale.y, layout.height),
  };
}

/** The client rect `box` is drawn over: its top left and its size in client px, whichever way its axes run. Where a
 *  reader wants the visual corner rather than the element's own (0, 0), which a reflection puts on the far edge. */
export function drawnRectOf(box: LayoutBox): { left: number; top: number; width: number; height: number } {
  const w = box.width * box.scale.x;
  const h = box.height * box.scale.y;
  return { left: Math.min(box.left, box.left + w), top: Math.min(box.top, box.top + h), width: Math.abs(w), height: Math.abs(h) };
}

const NO_INSET = { left: 0, top: 0, right: 0, bottom: 0 };

/** What {@link insetOf} reads off an element for its scrollbars, all whole px where present. */
interface ClientSized {
  offsetWidth?: number;
  offsetHeight?: number;
  clientWidth?: number;
  clientHeight?: number;
  clientLeft?: number;
  clientTop?: number;
}

/** The scrollbar gutter on each side of one axis: what the offset size holds beyond the client size and the borders,
 *  on the near side where the client edge sits that far past the near border (a left scrollbar, as right to left
 *  draws one), else the far side. Offset and client sizes are whole px while borders can be fractional, so under
 *  1 px is their rounding, not a scrollbar, and leaves the exact border and padding alone. */
function gutterOf(
  offset: number, client: number, clientNear: number | undefined, near: number, far: number,
): [number, number] {
  const gutter = offset - client - near - far;
  if (!(gutter >= 1)) return [0, 0];
  const nearInset = (clientNear ?? 0) - near;
  if (nearInset < 1) return [0, gutter];
  return gutter - nearInset < 1 ? [gutter, 0] : [nearInset, gutter - nearInset];
}

/** Border, scrollbar and padding on each side of `el`, in its CSS px: the scrollbar of a scroller sits between its
 *  border and its padding. None for an object that is not an element in a window, and no scrollbar for one that
 *  reports no client and offset sizes (an adapter, an `<svg>`) or no client box at all (an inline element). */
export function insetOf(el: ShownElement): typeof NO_INSET {
  const node = el as Partial<Element> & ClientSized;
  const style = node.nodeType === 1 ? node.ownerDocument?.defaultView?.getComputedStyle?.(node as Element) : undefined;
  if (!style) return NO_INSET;
  const border = (side: string) => parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0;
  const padding = (side: string) => parseFloat(style.getPropertyValue(`padding-${side}`)) || 0;
  const b = { left: border('left'), top: border('top'), right: border('right'), bottom: border('bottom') };
  const { offsetWidth: ow, offsetHeight: oh, clientWidth: cw, clientHeight: ch } = node;
  const sized = typeof ow === 'number' && typeof oh === 'number' && typeof cw === 'number' && typeof ch === 'number'
    && (cw > 0 || ch > 0);
  const [gl, gr] = sized ? gutterOf(ow, cw, node.clientLeft, b.left, b.right) : [0, 0];
  const [gt, gb] = sized ? gutterOf(oh, ch, node.clientTop, b.top, b.bottom) : [0, 0];
  return {
    left: b.left + gl + padding('left'),
    top: b.top + gt + padding('top'),
    right: b.right + gr + padding('right'),
    bottom: b.bottom + gb + padding('bottom'),
  };
}

/**
 * `el`'s content box, the {@link layoutBoxOf} box inside its border, any
 * scrollbar, and its padding: where a canvas's drawing buffer is stretched
 * across, an `<svg>`'s viewport, and what a `ResizeObserver` reports. Every canvas↔client mapping measures this box, so a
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
  const box = layoutBoxOf(scroller);
  // From the border box's corner, its own (0, 0), drawn at the far edge where a reflection runs an axis backward:
  // the border comes off below, and a scroller's padding scrolls with its content.
  const at = clientToCanvasRect(
    box,
    box.scale.x < 0 ? r.left + (r.width ?? 0) : r.left,
    box.scale.y < 0 ? r.top + (r.height ?? 0) : r.top,
  );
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
 * Null while either scale is 0, as under `scaleX(0)`: no client point maps into a flattened box. A negative scale,
 * a reflection, maps from `left`/`top` backward. Skip a hover or move
 * that has no point; a gesture in progress keeps its last one, and ends there.
 */
export function clientToCanvasRect(
  rect: { left: number; top: number; scale?: { x: number; y: number } },
  clientX: number,
  clientY: number,
): [number, number] | null {
  const { x, y } = rect.scale ?? { x: 1, y: 1 };
  // A negative scale is a reflection and maps; only a flattened or unbounded one does not.
  if (!(x !== 0 && Number.isFinite(x) && y !== 0 && Number.isFinite(y))) return null;
  // eslint-disable-next-line no-restricted-syntax -- the one place a client point is taken off a box's corner.
  return [(clientX - rect.left) / x, (clientY - rect.top) / y];
}
