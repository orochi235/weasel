import { clientScaleOf } from '@weasel-js/core';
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

/** The width of `el`'s border, in its layout px: its left and top edges, and both edges of each axis together. */
export function bordersOf(el: HTMLElement): { left: number; top: number; x: number; y: number } {
  const {
    clientLeft: left,
    clientTop: top,
    clientWidth,
    clientHeight,
    offsetWidth,
    offsetHeight,
  } = el;
  // An inline element reports no client box at all, which is not a border.
  if (clientWidth === 0 && clientHeight === 0) return { left: 0, top: 0, x: 0, y: 0 };
  return {
    left,
    top,
    x: left + Math.max(0, offsetWidth - clientWidth - left),
    y: top + Math.max(0, offsetHeight - clientHeight - top),
  };
}

/** `el`'s box, or `null` when there is no element or a transform collapses it, as `scale(0)` does: no client point
 *  maps into it then. */
export function hostBox(el: HTMLElement | null | undefined): HostBox | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const { x: scaleX, y: scaleY } = clientScaleOf(el, r);
  if (!(scaleX > 0 && scaleY > 0 && Number.isFinite(scaleX) && Number.isFinite(scaleY)))
    return null;
  const border = bordersOf(el);
  return {
    left: r.left + border.left * scaleX,
    top: r.top + border.top * scaleY,
    width: r.width / scaleX - border.x,
    height: r.height / scaleY - border.y,
    scaleX,
    scaleY,
  };
}

/**
 * How much the pages embedding `win` enlarge it: the scale an ancestor transform shows each frame element at, from
 * `win`'s up to the top-level page, along whichever axis it enlarges more, so a canvas backed at it is undersampled
 * along neither. A transform outside a frame's document is invisible to any measurement inside it. 1 at the top
 * level, and above a frame whose parent is another origin's.
 */
export function embedScale(win: Window | null | undefined): number {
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
    x *= scale.x;
    y *= scale.y;
    w = el.ownerDocument.defaultView;
  }
  return Math.max(x, y);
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
