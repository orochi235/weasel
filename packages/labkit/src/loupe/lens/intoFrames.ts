import { framesTo, isFrame, outOfFrame } from '../elementMap';
import { applyAffine, frameContentMap, invertAffine } from '../placement';

export { framesTo, isFrame, outOfFrame };

/** An element a point lands on, and the point in the client coordinates of that element's own document. */
export interface FramePoint {
  el: Element;
  x: number;
  y: number;
}

/** Where a point on a shadow host lands in its open shadow tree, or null with nothing nearer to land on. */
function intoShadow(host: Element, x: number, y: number): Element | null {
  const root = host.shadowRoot;
  const inner = root?.elementFromPoint?.(x, y);
  return inner && inner.getRootNode() === root ? inner : null;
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
