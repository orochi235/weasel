import { wheelPixels } from '@weasel-js/ui-input';

const SCROLLS = new Set(['auto', 'scroll', 'overlay']);
const HOLDS = new Set(['hidden', 'clip']);

type Axis = 'overflowX' | 'overflowY';

/** Whether the root leaves overflow `visible` on both axes, so CSS hands the body's overflow to the viewport. */
function bodyLendsOverflow(doc: Document): boolean {
  const view = doc.defaultView ?? window;
  const root = view.getComputedStyle(doc.documentElement);
  return !!doc.body && root.overflowX === 'visible' && root.overflowY === 'visible';
}

/** The viewport's overflow on `axis`: the root's, or the body's when the root lends it, as CSS propagates it. */
function viewportOverflow(doc: Document, axis: Axis): string {
  const view = doc.defaultView ?? window;
  const from = bodyLendsOverflow(doc) ? doc.body : doc.documentElement;
  return view.getComputedStyle(from)[axis];
}

function ownsOverflow(el: Element): boolean {
  const doc = el.ownerDocument;
  return el !== doc.body || !bodyLendsOverflow(doc);
}

function canScroll(el: Element, axis: Axis, style: CSSStyleDeclaration): boolean {
  const doc = el.ownerDocument;
  return el === doc.scrollingElement
    ? !HOLDS.has(viewportOverflow(doc, axis))
    : ownsOverflow(el) && SCROLLS.has(style[axis]);
}

function snapsOn(style: CSSStyleDeclaration, axis: 'x' | 'y'): boolean {
  const [snap] = (style.scrollSnapType || 'none').split(' ');
  if (snap === axis || snap === 'both') return true;
  const horizontalInline = style.writingMode === 'horizontal-tb';
  const inline = axis === (horizontalInline ? 'x' : 'y');
  return snap === (inline ? 'inline' : 'block');
}

function reversed(style: CSSStyleDeclaration, axis: 'x' | 'y'): boolean {
  const mode = style.writingMode || 'horizontal-tb';
  const inline = axis === (mode === 'horizontal-tb' ? 'x' : 'y');
  const rtl = style.direction === 'rtl';
  const backward = inline ? rtl !== (mode === 'sideways-lr') : mode.endsWith('-rl');
  const flex = style.display === 'flex' || style.display === 'inline-flex';
  const reverseFlex = flex && style.flexDirection === (inline ? 'row-reverse' : 'column-reverse');
  return backward !== reverseFlex;
}

function snapRetains(
  style: CSSStyleDeclaration,
  axis: 'x' | 'y',
  delta: number,
  before: number,
  span: number,
): boolean {
  if (!snapsOn(style, axis)) return false;
  const reverse = before < 0 || reversed(style, axis);
  return delta < 0 ? before > (reverse ? -span + 0.5 : 0) : before < (reverse ? 0 : span - 0.5);
}

function move(el: Element, style: CSSStyleDeclaration, dx: number, dy: number) {
  const left =
    dx !== 0 && el.scrollWidth > el.clientWidth && canScroll(el, 'overflowX', style) ? dx : 0;
  const top =
    dy !== 0 && el.scrollHeight > el.clientHeight && canScroll(el, 'overflowY', style) ? dy : 0;
  if (left === 0 && top === 0) return { x: false, y: false };
  const beforeX = el.scrollLeft;
  const beforeY = el.scrollTop;
  el.scrollBy({ left, top, behavior: 'instant' });
  // A snap can return the offset to the same position even within its scroll range.
  return {
    x:
      left !== 0 &&
      (el.scrollLeft !== beforeX ||
        snapRetains(style, 'x', left, beforeX, el.scrollWidth - el.clientWidth)),
    y:
      top !== 0 &&
      (el.scrollTop !== beforeY ||
        snapRetains(style, 'y', top, beforeY, el.scrollHeight - el.clientHeight)),
  };
}

/** The next element out in the flat tree, through a slot, a shadow root's host and out of a same-origin frame, as a
 *  scroll chains. */
function parentOf(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const root = el.getRootNode();
  // A frame's ShadowRoot is not this realm's, so `instanceof` would miss it.
  if (root !== el.ownerDocument && 'host' in root) return (root as ShadowRoot).host;
  try {
    return el.ownerDocument.defaultView?.frameElement ?? null;
  } catch {
    return null;
  }
}

function isScrollContainer(overflow: string): boolean {
  return SCROLLS.has(overflow) || overflow === 'hidden';
}

/** Whether `el`, a scroll container that cannot move further on `axis`, ends the scroll chain there through its
 *  `overscroll-behavior`, whether or not its content overflows. The viewport's is the root's. */
function holdsChain(el: Element, axis: Axis, style: CSSStyleDeclaration): boolean {
  const doc = el.ownerDocument;
  const viewport = el === doc.scrollingElement;
  if (!viewport && (!ownsOverflow(el) || !isScrollContainer(style[axis]))) return false;
  const own = viewport ? (doc.defaultView ?? window).getComputedStyle(doc.documentElement) : style;
  const behavior = axis === 'overflowX' ? own.overscrollBehaviorX : own.overscrollBehaviorY;
  return behavior === 'contain' || behavior === 'none';
}

/** The wheel's pixels over a box of `page` size. A Shift+wheel with no horizontal delta scrolls sideways, as a
 *  platform turns it. */
function pixelsFor(wheel: WheelEvent, page: { x: number; y: number }): { x: number; y: number } {
  if (!wheel.shiftKey || wheel.deltaX !== 0) return wheelPixels(wheel, page);
  const { y } = wheelPixels(wheel, { x: page.y, y: page.x });
  return { x: y, y: 0 };
}

/**
 * Scrolls, on each axis, the nearest element at or above `from` that a user could scroll in the wheel's direction, as
 * a browser does for a trusted wheel and does not for a dispatched one: an axis one scroller cannot take goes on to
 * its ancestors. Returns whether the wheel was spent: something moved, snap retained an axis, or a scroller's
 * `overscroll-behavior` ended the chain. A Ctrl+wheel, a pinch, scrolls nothing.
 */
export function scrollByWheel(from: Element, wheel: WheelEvent): boolean {
  if (wheel.ctrlKey) return false;
  // Which axes the wheel moves, whatever page size the first hit has: an inline span's is zero.
  const first = pixelsFor(wheel, { x: 1, y: 1 });
  let wantX = first.x !== 0;
  let wantY = first.y !== 0;
  let spent = false;
  for (let el: Element | null = from; el && (wantX || wantY); el = parentOf(el)) {
    const { x: dx, y: dy } = pixelsFor(wheel, { x: el.clientWidth, y: el.clientHeight });
    const style = (el.ownerDocument.defaultView ?? window).getComputedStyle(el);
    const { x, y } = move(el, style, wantX ? dx : 0, wantY ? dy : 0);
    const heldX = !x && wantX && holdsChain(el, 'overflowX', style);
    const heldY = !y && wantY && holdsChain(el, 'overflowY', style);
    spent ||= x || y || heldX || heldY;
    wantX &&= !(x || heldX);
    wantY &&= !(y || heldY);
  }
  return spent;
}
