import { clientScaleOf } from '@weasel-js/routing';
import type { Point } from '../instrument/types';
import type { ViewportSize } from './worldSpec';

/**
 * Where an element's padding box sits on the page — inside its border, where an absolutely placed child such as a
 * canvas starts — and how much an ancestor transform (a `<Stage>`, a lens) scales it: `left`/`top` in client px,
 * `width`/`height` in its own layout px, which is what a canvas stack draws in.
 */
export interface HostBox {
  left: number;
  top: number;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
}

/** A length the computed style gives in px, or 0. */
const px = (value: string | undefined): number => {
  const n = Number.parseFloat(value ?? '');
  return Number.isFinite(n) ? n : 0;
};

/** A scrollbar between an edge's border and the padding box: what `offset - client` holds beyond the border widths.
 *  Under 2 px it is the two sizes' rounding to whole px, not a scrollbar. */
const scrollbar = (offset: number, client: number, borders: number): number => {
  const gap = offset - client - borders;
  return gap >= 2 ? gap : 0;
};

/** The width of `el`'s border, in its layout px to the fraction its computed style keeps: its left and top edges, and
 *  both edges of each axis together, with any scrollbar, which a child placed inside the border does not cover. */
export function bordersOf(el: HTMLElement): { left: number; top: number; x: number; y: number } {
  const { clientWidth, clientHeight, offsetWidth, offsetHeight } = el;
  // An inline element reports no client box at all, which is not a border.
  if (clientWidth === 0 && clientHeight === 0) return { left: 0, top: 0, x: 0, y: 0 };
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  const left = px(style?.borderLeftWidth);
  const right = px(style?.borderRightWidth);
  const top = px(style?.borderTopWidth);
  const bottom = px(style?.borderBottomWidth);
  return {
    left,
    top,
    x: left + right + scrollbar(offsetWidth, clientWidth, left + right),
    y: top + bottom + scrollbar(offsetHeight, clientHeight, top + bottom),
  };
}

/** `el`'s box, or `null` when there is no element or a transform collapses it, as `scale(0)` does: no client point
 *  maps into it then. */
export function hostBox(el: HTMLElement | null | undefined): HostBox | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const signed = clientScaleOf(el, r);
  // The box as drawn: sizes scale by the absolute value, and a reflected axis draws its far border on the near side.
  const scaleX = Math.abs(signed.x);
  const scaleY = Math.abs(signed.y);
  if (!(scaleX > 0 && scaleY > 0 && Number.isFinite(scaleX) && Number.isFinite(scaleY)))
    return null;
  const border = bordersOf(el);
  const nearX = signed.x < 0 ? border.x - border.left : border.left;
  const nearY = signed.y < 0 ? border.y - border.top : border.top;
  return {
    left: r.left + nearX * scaleX,
    top: r.top + nearY * scaleY,
    width: r.width / scaleX - border.x,
    height: r.height / scaleY - border.y,
    scaleX,
    scaleY,
  };
}

/**
 * How much the pages embedding `win` enlarge it, per axis: the scale an ancestor transform shows each frame element
 * at, from `win`'s up to the top-level page, each axis composed on its own so a frame stretched one way and a page in
 * it stretched the other need no more than either. A transform outside a frame's document is invisible to any
 * measurement inside it. 1 at the top level, and above a frame whose parent is another origin's.
 */
export function embedScale(win: Window | null | undefined): { x: number; y: number } {
  let x = 1;
  let y = 1;
  for (let w = win; w; ) {
    let el: Element | null;
    try {
      el = w.frameElement;
    } catch {
      break;
    }
    if (!el) break;
    // CSS zoom on the frame or above it already reaches the frame's devicePixelRatio; only a transform does not.
    const zoom = el.currentCSSZoom || 1;
    const r = el.getBoundingClientRect();
    const frame = el as HTMLElement;
    const scale = clientScaleOf(
      {
        getBoundingClientRect: () => r,
        offsetWidth: frame.offsetWidth * zoom,
        offsetHeight: frame.offsetHeight * zoom,
      },
      r,
    );
    // An enlargement: a reflected frame enlarges as much.
    x *= Math.abs(scale.x);
    y *= Math.abs(scale.y);
    w = el.ownerDocument.defaultView;
  }
  return { x, y };
}

/** `el`'s size in its own layout px, or `null` when it has none. */
export function layoutSize(el: HTMLElement | null | undefined): ViewportSize | null {
  const box = hostBox(el);
  return box && box.width > 0 && box.height > 0 ? { width: box.width, height: box.height } : null;
}

/** `el`'s size as drawn on the page, ancestor transforms included, or `null`
 *  when it has none. */
export function clientSize(el: HTMLElement | null | undefined): ViewportSize | null {
  const r = el?.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? { width: r.width, height: r.height } : null;
}

/** A client point as layout px from the box's top-left, or `null` with no box to map into. */
export function clientToHost(box: HostBox, cx: number, cy: number): Point;
export function clientToHost(box: HostBox | null, cx: number, cy: number): Point | null;
export function clientToHost(box: HostBox | null, cx: number, cy: number): Point | null {
  if (!box) return null;
  return { x: (cx - box.left) / box.scaleX, y: (cy - box.top) / box.scaleY };
}

/** Layout px from the box's top-left as a client point. */
export function hostToClient(box: HostBox, x: number, y: number): Point {
  return { x: box.left + x * box.scaleX, y: box.top + y * box.scaleY };
}
