import { isContainingBlock } from '@weasel-js/react';
import { drawnParentOf } from '../drawnParentOf';
import { isHtmlElement } from '../isHtmlElement';
import { measureBlock } from './measureBlock';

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
  readonly skewX?: number;
  readonly skewY?: number;
  readonly projectX?: number;
  readonly projectY?: number;
  /** The overlay’s zoom relative to its block. */
  readonly localScale?: number;
  /** The block's border and scroll offset, in its own px: what lies between its corner and where `top: 0` sits. */
  readonly insetLeft: number;
  readonly insetTop: number;
}

const UNSCALED: BlockFrame = { left: 0, top: 0, scaleX: 1, scaleY: 1, insetLeft: 0, insetTop: 0 };

/** The containing block for a positioned overlay. The root element stands for the viewport. */
export function containingBlock(el: HTMLElement): Element {
  const position = el.ownerDocument.defaultView?.getComputedStyle(el).position;
  return blockForChildOf(drawnParentOf(el), el.ownerDocument, position === 'fixed' ? 'fixed' : 'absolute');
}

export function blockForChildOf(el: Element | null, document: Document, position = 'absolute'): Element {
  const root = document.documentElement;
  for (let at = el; at && at !== root; at = drawnParentOf(at)) {
    const style = at.ownerDocument.defaultView?.getComputedStyle(at);
    if (style && isContainingBlock(at, style.position ? position : 'fixed', style)) return at;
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
  return readFrame(block, zoomed, true);
}

/** The style estimate is enough to choose a positioning mode before measuring the positioned box. */
export function estimatedBlockFrame(block: Element): BlockFrame {
  return readFrame(block, undefined, false);
}

function readFrame(block: Element, zoomed: Element | undefined, measure: boolean): BlockFrame {
  const view = block.ownerDocument.defaultView;
  const style = view?.getComputedStyle(block);
  const child = zoomed && view?.getComputedStyle(zoomed);
  const position = child?.position === 'fixed' ? 'fixed' : 'absolute';
  const holds = isContainingBlock(block, position, style);
  const viewport = block === block.ownerDocument.documentElement && !holds;
  const between = zoomed ? cssZoomOf(zoomed) / (viewport ? 1 : cssZoomOf(block)) : 1;
  const parent = zoomed?.parentNode ?? block;
  if (measure && block.isConnected && (holds || (viewport && between !== 1)) && parent) {
    const insetLeft = viewport ? 0 : (block.clientLeft - block.scrollLeft) / between;
    const insetTop = viewport ? 0 : (block.clientTop - block.scrollTop) / between;
    const measured = measureBlock(parent, position, child?.getPropertyValue('zoom') ?? '', insetLeft, insetTop, zoomed?.getAttribute('slot') ?? undefined);
    if (measured) return between === 1 ? measured : { ...measured, localScale: between };
  }
  const own = viewport || !isHtmlElement(block) ? UNSCALED : drawnFrame(block);
  return between === 1 ? own : {
    ...own,
    localScale: between,
    scaleX: own.scaleX * between,
    scaleY: own.scaleY * between,
    skewX: (own.skewX ?? 0) * between,
    skewY: (own.skewY ?? 0) * between,
    insetLeft: own.insetLeft / between,
    insetTop: own.insetTop / between,
  };
}

function drawnFrame(block: HTMLElement): BlockFrame {
  const rect = realRect(block);
  const matrix = drawnTransform(block);
  const zoom = cssZoomOf(block);
  const skewX = (matrix?.c ?? 0) * zoom;
  const skewY = (matrix?.b ?? 0) * zoom;
  const upright = skewX === 0 && skewY === 0;
  const styledX = (matrix?.a ?? 1) * zoom;
  const styledY = (matrix?.d ?? 1) * zoom;
  const scaleX = upright ? drawnScale(styledX, rect.width, block.offsetWidth) : styledX;
  const scaleY = upright ? drawnScale(styledY, rect.height, block.offsetHeight) : styledY;
  const insetLeft = block.clientLeft - block.scrollLeft;
  const insetTop = block.clientTop - block.scrollTop;
  if (scaleX * scaleY === skewX * skewY) return { ...UNSCALED, left: rect.left, top: rect.top, insetLeft, insetTop };

  // The client rect reports the visual minimum, which can be a different corner on each axis.
  const left = rect.left - (skewX === 0 ? Math.min(0, Math.sign(scaleX)) * rect.width
    : Math.min(0, scaleX * block.offsetWidth) + Math.min(0, skewX * block.offsetHeight));
  const top = rect.top - (skewY === 0 ? Math.min(0, Math.sign(scaleY)) * rect.height
    : Math.min(0, skewY * block.offsetWidth) + Math.min(0, scaleY * block.offsetHeight));
  return { left, top, scaleX, scaleY, skewX, skewY, insetLeft, insetTop };
}

function drawnTransform(block: Element): DOMMatrix | undefined {
  const view = block.ownerDocument.defaultView;
  if (!view?.DOMMatrix) return undefined;
  let matrix = new view.DOMMatrix();
  for (let at: Element | null = block; at; at = drawnParentOf(at)) {
    const style = view.getComputedStyle(at);
    if (style.display === 'contents'
      || (style.display === 'inline' && isHtmlElement(at) && !/^(img|video|audio|iframe|canvas|object|embed|input|textarea|select)$/.test(at.localName))) continue;
    const local = style.transform && style.transform !== 'none' ? new view.DOMMatrix(style.transform) : new view.DOMMatrix();
    const scale = style.getPropertyValue('scale');
    if (scale && scale !== 'none') {
      const [x = 1, y = x, z = 1] = scale.split(/\s+/).map((value) =>
        Number.parseFloat(value) / (value.endsWith('%') ? 100 : 1));
      local.preMultiplySelf(new view.DOMMatrix().scaleSelf(x, y, z));
    }
    const rotate = style.getPropertyValue('rotate');
    if (rotate && rotate !== 'none') {
      const parts = rotate.split(/\s+/);
      const angle = Number.parseFloat(parts.pop() ?? '0');
      const axis = parts.join(' ');
      const [x = 0, y = 0, z = 1] = axis === 'x' ? [1, 0, 0]
        : axis === 'y' ? [0, 1, 0] : parts.map(Number);
      local.preMultiplySelf(new view.DOMMatrix().rotateAxisAngleSelf(x, y, z, angle));
    }
    matrix = matrix.preMultiplySelf(local);
  }
  return matrix;
}

/** The `zoom` the browser reports `el` drawn at, its own and its ancestors' together, or 1 where it reports none. */
function cssZoomOf(el: Element): number {
  const reported = 'currentCSSZoom' in el ? el.currentCSSZoom : undefined;
  if (typeof reported === 'number' && reported > 0) return reported;
  let zoom = 1;
  for (let at: Element | null = el; at; at = drawnParentOf(at)) {
    const value = at.ownerDocument.defaultView?.getComputedStyle(at).getPropertyValue('zoom') ?? '';
    const factor = Number.parseFloat(value) / (value.endsWith('%') ? 100 : 1);
    if (factor > 0) zoom *= factor;
  }
  return zoom;
}

/**
 * The scale an unrotated box is drawn at: `styled`, what its styles compose to, unless its drawn size contradicts that
 * by more than `offsetWidth`'s rounding. An SVG `viewBox` around a `foreignObject` resizes it with no style to read.
 */
function drawnScale(styled: number, drawn: number, own: number): number {
  const agrees = Math.abs(drawn - Math.abs(styled) * own) < Math.max(1, Math.abs(styled));
  return agrees || styled === 0 || !(own > 0 && drawn > 0) ? styled : Math.sign(styled) * (drawn / own);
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

export const isScaled = (frame: BlockFrame): boolean =>
  frame.scaleX !== 1 || frame.scaleY !== 1 || !!frame.skewX || !!frame.skewY || !!frame.projectX || !!frame.projectY;

function inverseOffset(x: number, y: number, frame: BlockFrame): { x: number; y: number } {
  const p = frame.projectX ?? 0;
  const q = frame.projectY ?? 0;
  const a = frame.scaleX - x * p;
  const b = (frame.skewX ?? 0) - x * q;
  const c = (frame.skewY ?? 0) - y * p;
  const d = frame.scaleY - y * q;
  const determinant = a * d - b * c;
  return { x: (d * x - b * y) / determinant, y: (a * y - c * x) / determinant };
}

/** A client point as the `left` and `top` that put a positioned child of the frame's block on it. */
export function clientToBlock(point: { x: number; y: number }, frame: BlockFrame): { x: number; y: number } {
  const own = inverseOffset(point.x - frame.left, point.y - frame.top, frame);
  return { x: own.x - frame.insetLeft, y: own.y - frame.insetTop };
}

export function pointInClientUnits(x: number, y: number, frame: BlockFrame): { x: number; y: number } {
  const divisor = 1 + (frame.projectX ?? 0) * x + (frame.projectY ?? 0) * y;
  return {
    x: frame.left + (frame.scaleX * x + (frame.skewX ?? 0) * y) / divisor,
    y: frame.top + ((frame.skewY ?? 0) * x + frame.scaleY * y) / divisor,
  };
}

export function pointInLocalUnits(x: number, y: number, frame: BlockFrame): { x: number; y: number } {
  return inverseOffset(x - frame.left, y - frame.top, frame);
}

/** The client bounds of a block-local rectangle, including the visual offset from its mapped origin. */
export function rectInClientUnits(rect: DOMRectReadOnly, frame: BlockFrame): DOMRect {
  if (frame.projectX || frame.projectY) return mappedBounds(rect, (x, y) => pointInClientUnits(x, y, frame));
  const skewX = frame.skewX ?? 0;
  const skewY = frame.skewY ?? 0;
  const acrossX = frame.scaleX * rect.width;
  const acrossY = skewY * rect.width;
  const downX = skewX * rect.height;
  const downY = frame.scaleY * rect.height;
  return new DOMRect(
    frame.left + frame.scaleX * rect.x + skewX * rect.y + Math.min(0, acrossX) + Math.min(0, downX),
    frame.top + skewY * rect.x + frame.scaleY * rect.y + Math.min(0, acrossY) + Math.min(0, downY),
    Math.abs(acrossX) + Math.abs(downX),
    Math.abs(acrossY) + Math.abs(downY),
  );
}

/** The bounds of a client rect mapped into block px, relative to the supplied origin. */
export function rectInLocalUnits(rect: DOMRectReadOnly, x: number, y: number, frame: BlockFrame): DOMRect {
  if (frame.projectX || frame.projectY) {
    const origin = pointInLocalUnits(x, y, frame);
    const bounds = mappedBounds(rect, (cx, cy) => pointInLocalUnits(cx, cy, frame));
    bounds.x -= origin.x;
    bounds.y -= origin.y;
    return bounds;
  }
  const origin = inverseOffset(rect.left - x, rect.top - y, frame);
  const across = inverseOffset(rect.width, 0, frame);
  const down = inverseOffset(0, rect.height, frame);
  return new DOMRect(
    origin.x + Math.min(0, across.x) + Math.min(0, down.x),
    origin.y + Math.min(0, across.y) + Math.min(0, down.y),
    Math.abs(across.x) + Math.abs(down.x),
    Math.abs(across.y) + Math.abs(down.y),
  );
}

function mappedBounds(rect: DOMRectReadOnly, map: (x: number, y: number) => { x: number; y: number }): DOMRect {
  const a = map(rect.left, rect.top);
  const b = map(rect.right, rect.top);
  const c = map(rect.right, rect.bottom);
  const d = map(rect.left, rect.bottom);
  const x = Math.min(a.x, b.x, c.x, d.x);
  const y = Math.min(a.y, b.y, c.y, d.y);
  return new DOMRect(x, y, Math.max(a.x, b.x, c.x, d.x) - x, Math.max(a.y, b.y, c.y, d.y) - y);
}

/** A client rect in block px, anchored at the client's visual border-box minimum for React Aria. */
export function inBlockUnits(rect: DOMRectReadOnly, frame: BlockFrame): DOMRect {
  if (!isScaled(frame)) return DOMRect.fromRect(rect);
  const local = rectInLocalUnits(rect, frame.left, frame.top, frame);
  return new DOMRect(frame.left + local.x, frame.top + local.y, local.width, local.height);
}

/**
 * A trigger's client rect as React Aria's placement must be handed it to put `overlay` against that trigger: in the
 * px of the overlay's containing block. Before the overlay is mounted there is no block to read, and the rect is
 * returned as given.
 */
export function targetInBlockUnits(rect: DOMRectReadOnly, overlay: HTMLElement | null): DOMRect {
  if (!overlay) return DOMRect.fromRect(rect);
  const block = containingBlock(overlay);
  const frame = blockFrame(block, overlay);
  const local = inBlockUnits(rect, frame);
  if (block === block.ownerDocument.documentElement) return local;
  const bounds = realRect(block);
  local.x += bounds.left - frame.left;
  local.y += bounds.top - frame.top;
  return local;
}
