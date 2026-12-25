import { contentOf, elementMapOf, framesTo, isFrame, outOfFrame } from '../elementMap';
import type { LoupePoint } from './lensTypes';

export { framesTo, isFrame, outOfFrame };

/** An element a point lands on, and the point in the client coordinates of that element's own document. */
export interface FramePoint {
  el: Element;
  x: number;
  y: number;
  /** Outer client px per client px of `el`'s document, on each axis: 1 outside any frame. */
  scale: { x: number; y: number };
}

/** Where a point on a shadow host lands in its open shadow tree, or null with nothing nearer to land on. */
function intoShadow(host: Element, x: number, y: number): Element | null {
  const inner = host.shadowRoot?.elementFromPoint?.(x, y) ?? null;
  return inner === host ? null : inner;
}

/** Where a client point lands in `frame`'s document's client px, and how much it is scaled on each axis: through the
 *  inverse of {@link elementMapOf}, so a mirrored or turned frame is met where it is drawn. */
function intoFrameBox(
  frame: HTMLIFrameElement,
  x: number,
  y: number,
): { x: number; y: number; scale: { x: number; y: number } } | null {
  const map = elementMapOf(frame);
  if (!map) return null;
  const { m } = map;
  const det = m[0] * m[3] - m[1] * m[2];
  const dx = x - map.left;
  const dy = y - map.top;
  const offset = contentOf(frame);
  return {
    x: (m[3] * dx - m[2] * dy) / det - offset.x,
    y: (m[0] * dy - m[1] * dx) / det - offset.y,
    scale: { x: Math.hypot(m[0], m[1]), y: Math.hypot(m[2], m[3]) },
  };
}

/** A frame's document as a point outside the frame meets it. */
export interface FrameView {
  /** The point in the document's client px. */
  at: LoupePoint;
  /** Outer client px per client px of the document, on each axis. */
  scale: { x: number; y: number };
  /** The viewport the document is laid out in. */
  width: number;
  height: number;
}

/** Where `client`, a client point of `outer`, lies in the document `frame` shows, through every frame between the two,
 *  whether or not it is inside their viewports. Null where the point has no place there. */
export function frameViewAt(
  frame: HTMLIFrameElement,
  client: LoupePoint,
  outer: Document,
): FrameView | null {
  let { x, y } = client;
  let scale = { x: 1, y: 1 };
  if (frame.ownerDocument !== outer) {
    const holder = frame.ownerDocument.defaultView?.frameElement;
    const view = holder && isFrame(holder) ? frameViewAt(holder, client, outer) : null;
    if (!view) return null;
    ({ x, y } = view.at);
    scale = view.scale;
  }
  const local = intoFrameBox(frame, x, y);
  if (!local) return null;
  const { width, height } = contentOf(frame);
  return {
    at: { x: local.x, y: local.y },
    scale: { x: scale.x * local.scale.x, y: scale.y * local.scale.y },
    width,
    height,
  };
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
    const local = doc && intoFrameBox(frame, at.x, at.y);
    if (!doc || !local) break;
    const { x, y } = local;
    const inner = doc.elementFromPoint(x, y);
    if (!inner) break;
    const scale = { x: at.scale.x * local.scale.x, y: at.scale.y * local.scale.y };
    at = { el: inner, x, y, scale };
  }
  return at;
}
