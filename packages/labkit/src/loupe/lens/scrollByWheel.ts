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

function canMove(
  el: Element,
  axis: Axis,
  style: CSSStyleDeclaration,
  at: number,
  room: number,
  delta: number,
): boolean {
  if (delta === 0 || room <= 0) return false;
  const doc = el.ownerDocument;
  if (el === doc.scrollingElement) {
    if (HOLDS.has(viewportOverflow(doc, axis))) return false;
  } else if (!SCROLLS.has(style[axis])) return false;
  // A body whose overflow went to the viewport is no scroll container itself.
  else if (el === doc.body && bodyLendsOverflow(doc)) return false;
  const from = endsAtOrigin(style, axis) ? at + room : at;
  return delta > 0 ? from < room - 0.5 : from > 0.5;
}

/** Whether `axis` scrolls from its far end, its offset running from -room to 0: an RTL box's sideways, a
 *  `row-reverse` flex box's sideways (both together cancel), and a `column-reverse` flex box's down. */
function endsAtOrigin(style: CSSStyleDeclaration, axis: Axis): boolean {
  const flex = style.display === 'flex' || style.display === 'inline-flex';
  if (axis === 'overflowY') return flex && style.flexDirection === 'column-reverse';
  return (style.direction === 'rtl') !== (flex && style.flexDirection === 'row-reverse');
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

/** Whether `el`, a scroll container that cannot move further on `axis`, ends the scroll chain there through its
 *  `overscroll-behavior`, whether or not its content overflows. The viewport's is the root's. */
function holdsChain(el: Element, axis: Axis, style: CSSStyleDeclaration): boolean {
  const doc = el.ownerDocument;
  const viewport = el === doc.scrollingElement;
  if (!viewport && !SCROLLS.has(style[axis])) return false;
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
 * its ancestors. Returns whether the wheel was spent: something moved, or a scroller's `overscroll-behavior` ended
 * the chain. A Ctrl+wheel, a pinch, scrolls nothing.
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
    const roomX = el.scrollWidth - el.clientWidth;
    const roomY = el.scrollHeight - el.clientHeight;
    const x = wantX && canMove(el, 'overflowX', style, el.scrollLeft, roomX, dx);
    const y = wantY && canMove(el, 'overflowY', style, el.scrollTop, roomY, dy);
    if (x || y) el.scrollBy({ left: x ? dx : 0, top: y ? dy : 0 });
    const heldX = !x && wantX && holdsChain(el, 'overflowX', style);
    const heldY = !y && wantY && holdsChain(el, 'overflowY', style);
    spent ||= x || y || heldX || heldY;
    wantX &&= !(x || heldX);
    wantY &&= !(y || heldY);
  }
  return spent;
}
