import { drawnParentOf } from '../drawnParentOf';
import { isHtmlElement } from '../isHtmlElement';

/**
 * Where an absolutely or fixed positioned element's own px land on screen.
 *
 * An overlay's `top` and `left` are px of its containing block, while every measurement a placement starts from —
 * a trigger's `getBoundingClientRect`, a pointer's `clientX` — is client px. The two agree until an ancestor of the
 * block is drawn at another size, by `transform: scale()` or `zoom`, as a magnifier draws its copy: then a client
 * offset written as a `top` lands that many times too far from the block's corner.
 */
export interface BlockFrame {
  /** The client position of the block's border-box corner. */
  readonly left: number;
  readonly top: number;
  /** Client px per px of the block, on each axis. 1 and 1 when nothing above the block resizes it. */
  readonly scaleX: number;
  readonly scaleY: number;
  /** The block's border and scroll offset, in its own px: what lies between its corner and where `top: 0` sits. */
  readonly insetLeft: number;
  readonly insetTop: number;
}

const UNSCALED: BlockFrame = { left: 0, top: 0, scaleX: 1, scaleY: 1, insetLeft: 0, insetTop: 0 };

// Set to anything but its initial value, each makes the element a containing block, and so does naming it in
// `will-change`.
const HOLDING_PROPERTIES = new Set([
  'transform', 'scale', 'translate', 'rotate', 'perspective', 'filter', 'backdrop-filter', 'contain', 'offset-path',
  'transform-style',
]);

const willHold = (willChange: string): boolean =>
  willChange.split(',').some((name) => HOLDING_PROPERTIES.has(name.trim()));

/** True when `el` is the containing block for absolutely positioned descendants by its own style alone. */
export function holdsPositioned(el: Element): boolean {
  const style = getComputedStyle(el);
  const set = (value: string | undefined) => Boolean(value) && value !== 'none';
  return (
    set(style.transform) ||
    set(style.scale) ||
    set(style.translate) ||
    set(style.rotate) ||
    set(style.perspective) ||
    set(style.filter) ||
    set(style.backdropFilter) ||
    set(style.getPropertyValue('offset-path')) ||
    style.getPropertyValue('transform-style') === 'preserve-3d' ||
    willHold(style.getPropertyValue('will-change')) ||
    /paint|layout|strict|content/.test(style.contain ?? '') ||
    // Each applies layout containment: a size container, and content-visibility at any value but visible.
    !['', 'normal'].includes(style.getPropertyValue('container-type')) ||
    !['', 'visible'].includes(style.getPropertyValue('content-visibility'))
  );
}

/**
 * The containing block an absolutely or fixed positioned `el` is placed in, by the same reading React Aria's
 * placement makes: the offset parent, or for a fixed element the nearest ancestor that holds positioned
 * descendants. The root element stands for the viewport.
 */
export function containingBlock(el: HTMLElement): Element {
  const root = el.ownerDocument.documentElement;
  const parent = el.offsetParent;
  if (parent) {
    const body = el.ownerDocument.body;
    if (parent === body && getComputedStyle(body).position === 'static' && !holdsPositioned(body)) return root;
    return parent;
  }
  for (let at = drawnParentOf(el); at && at !== root; at = drawnParentOf(at)) {
    if (holdsPositioned(at)) return at;
  }
  return root;
}

/** `el`'s client rect as the browser lays it out, past any `getBoundingClientRect` of its own (an overlay frame's). */
export const realRect = (el: Element): DOMRect => Element.prototype.getBoundingClientRect.call(el);

/**
 * How `block`'s own px map to client px. The root element, standing for the viewport, maps one to one. A `zoom`
 * between `block` and `zoomed`, a positioned element in it, zooms `zoomed`'s offsets too, and is taken in.
 */
export function blockFrame(block: Element, zoomed?: Element): BlockFrame {
  const root = block === block.ownerDocument.documentElement;
  const own = root || !isHtmlElement(block) ? UNSCALED : drawnFrame(block);
  const between = zoomed ? cssZoomOf(zoomed) / (root ? 1 : cssZoomOf(block)) : 1;
  return between === 1 ? own : { ...own, scaleX: own.scaleX * between, scaleY: own.scaleY * between };
}

function drawnFrame(block: HTMLElement): BlockFrame {
  const rect = realRect(block);
  return {
    left: rect.left,
    top: rect.top,
    scaleX: scaleOf(rect.width, block.offsetWidth),
    scaleY: scaleOf(rect.height, block.offsetHeight),
    insetLeft: block.clientLeft - block.scrollLeft,
    insetTop: block.clientTop - block.scrollTop,
  };
}

/** The `zoom` the browser reports `el` drawn at, its own and its ancestors' together, or 1 where it reports none. */
function cssZoomOf(el: Element): number {
  const reported = 'currentCSSZoom' in el ? el.currentCSSZoom : undefined;
  return typeof reported === 'number' && reported > 0 ? reported : 1;
}

// offsetWidth is rounded to a whole px, so an unscaled box 300.4px wide reads as drawn at 0.9987. A box drawn at no
// size (a `scale(0)` an animation starts from) has no mapping to invert, and is read as unscaled until it has one.
function scaleOf(drawn: number, own: number): number {
  return own > 0 && drawn > 0 && Math.abs(drawn - own) >= 1 ? drawn / own : 1;
}

/**
 * The `zoom` `el` is drawn at, its own and its ancestors' together: 1 without one. Where the browser does not report
 * it, `el`'s drawn size over its own stands in, which is the zoom alone where no transform lies above `el`.
 */
export function zoomOf(el: Element): number {
  if ('currentCSSZoom' in el && typeof el.currentCSSZoom === 'number') return cssZoomOf(el);
  return isHtmlElement(el) ? scaleOf(realRect(el).width, el.offsetWidth) : 1;
}

export const isScaled = (frame: BlockFrame): boolean => frame.scaleX !== 1 || frame.scaleY !== 1;

/** A client point as the `left` and `top` that put a positioned child of the frame's block on it. */
export function clientToBlock(point: { x: number; y: number }, frame: BlockFrame): { x: number; y: number } {
  return {
    x: (point.x - frame.left) / frame.scaleX - frame.insetLeft,
    y: (point.y - frame.top) / frame.scaleY - frame.insetTop,
  };
}

/**
 * A client rect, shrunk about the block's corner into the block's own px but still written as client
 * coordinates: so that subtracting the block's client corner from it, as React Aria's placement does, gives the
 * rect's offset from that corner in the block's px.
 */
export function inBlockUnits(rect: DOMRectReadOnly, frame: BlockFrame): DOMRect {
  if (!isScaled(frame)) return DOMRect.fromRect(rect);
  return new DOMRect(
    frame.left + (rect.left - frame.left) / frame.scaleX,
    frame.top + (rect.top - frame.top) / frame.scaleY,
    rect.width / frame.scaleX,
    rect.height / frame.scaleY,
  );
}

/**
 * A trigger's client rect as React Aria's placement must be handed it to put `overlay` against that trigger: in the
 * px of the overlay's containing block. Before the overlay is mounted there is no block to read, and the rect is
 * returned as given.
 */
export function targetInBlockUnits(rect: DOMRectReadOnly, overlay: HTMLElement | null): DOMRect {
  return overlay ? inBlockUnits(rect, blockFrame(containingBlock(overlay), overlay)) : DOMRect.fromRect(rect);
}
