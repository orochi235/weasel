import { contentOf, framesTo, isFrame, outOfFrame } from '../elementMap';
import { type Affine, applyAffine, frameContentMap, frameMapTo, invertAffine } from '../placement';
import type { LoupePoint } from './lensTypes';

export { framesTo, isFrame, outOfFrame };

/** An element a point lands on, and the point in the client coordinates of that element's own document. */
export interface FramePoint {
  el: Element;
  x: number;
  y: number;
}

/** Where a point on a shadow host lands in its open shadow tree, or null with nothing nearer to land on. */
function intoShadow(host: Element, x: number, y: number): Element | null {
  const inner = host.shadowRoot?.elementFromPoint?.(x, y) ?? null;
  return inner === host ? null : inner;
}

/** A frame's document as a point outside the frame meets it. */
export interface FrameView {
  /** The point in the document's client px. */
  at: LoupePoint;
  /** From the frame document to outer client px. */
  map: Affine;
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
  const map = frameMapTo(frame, outer);
  const inverse = map && invertAffine(map);
  if (!map || !inverse) return null;
  const { width, height } = contentOf(frame);
  return { at: applyAffine(inverse, client), map, width, height };
}

/**
 * Follows a point that landed on a frame into the frame's document, and one that landed on a shadow host into its
 * open shadow tree, on through any frame or shadow tree there, as a browser's own hit test does for real input. A
 * document's `elementFromPoint` answers with the frame element or the host and stops. It stops at a cross-origin
 * frame, whose document it cannot read, at a closed shadow root, and at a point outside a frame's viewport, which
 * the frame's `elementFromPoint` answers with null.
 */
export function intoFrames(el: Element, x: number, y: number): FramePoint {
  let at: FramePoint = { el, x, y };
  for (;;) {
    if (!isFrame(at.el)) {
      const inner = intoShadow(at.el, at.x, at.y);
      if (!inner) break;
      at = { ...at, el: inner };
      continue;
    }
    const frame = at.el;
    const doc = frame.contentDocument;
    const map = doc && frameContentMap(frame);
    const inverse = map && invertAffine(map);
    if (!doc || !inverse) break;
    const { x, y } = applyAffine(inverse, at);
    const inner = doc.elementFromPoint(x, y);
    if (!inner) break;
    at = { el: inner, x, y };
  }
  return at;
}
