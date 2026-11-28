/** An element a point lands on, and the point in the client coordinates of that element's own document. */
export interface FramePoint {
  el: Element;
  x: number;
  y: number;
  /** Outer client px per client px of `el`'s document, on each axis: 1 outside any frame. */
  scale: { x: number; y: number };
}

export function isFrame(el: Element): el is HTMLIFrameElement {
  return el.localName === 'iframe' || el.localName === 'frame';
}

/** Where a point on a shadow host lands in its open shadow tree, or null with nothing nearer to land on. */
function intoShadow(host: Element, x: number, y: number): Element | null {
  const inner = host.shadowRoot?.elementFromPoint?.(x, y) ?? null;
  return inner === host ? null : inner;
}

/**
 * Follows a point that landed on a frame into the frame's document, and one that landed on a shadow host into its
 * open shadow tree, on through any frame or shadow tree there, as a browser's own hit test does for real input. A
 * document's `elementFromPoint` answers with the frame element or the host and stops. It stops at a cross-origin
 * frame, whose document it cannot read, at a closed shadow root, and at a point outside a frame's viewport, which
 * the frame's `elementFromPoint` answers with null.
 */
export function intoFrames(el: Element, x: number, y: number): FramePoint {
  let at: FramePoint = { el, x, y, scale: { x: 1, y: 1 } };
  for (;;) {
    if (!isFrame(at.el)) {
      const inner = intoShadow(at.el, at.x, at.y);
      if (!inner) break;
      at = { ...at, el: inner };
      continue;
    }
    const frame = at.el;
    const doc = frame.contentDocument;
    if (!doc) break;
    const box = frame.getBoundingClientRect();
    const scaleX = frame.offsetWidth > 0 ? box.width / frame.offsetWidth : 1;
    const scaleY = frame.offsetHeight > 0 ? box.height / frame.offsetHeight : 1;
    const style = (frame.ownerDocument.defaultView ?? window).getComputedStyle(frame);
    const left = box.left + (frame.clientLeft + parseFloat(style.paddingLeft)) * scaleX;
    const top = box.top + (frame.clientTop + parseFloat(style.paddingTop)) * scaleY;
    const x = (at.x - left) / scaleX;
    const y = (at.y - top) / scaleY;
    const inner = doc.elementFromPoint(x, y);
    if (!inner) break;
    at = { el: inner, x, y, scale: { x: at.scale.x * scaleX, y: at.scale.y * scaleY } };
  }
  return at;
}
