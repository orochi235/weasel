import { clientToCanvas } from '@weasel-js/routing';
import type { Point } from '@weasel-js/geom';

/**
 * A client point in the px of the box `frame` fills, an SVG drawn across it: inverted through its screen matrix, so a
 * scaled or rotated ancestor maps it back. Without one (an HTML frame, or jsdom) it is mapped by `clientToCanvas`,
 * which divides out the scale an ancestor draws the frame at. Null while a transform flattens the frame.
 */
export function boxPoint(frame: Element, clientX: number, clientY: number): Point | null {
  // Duck-typed, not `instanceof SVGGraphicsElement`: an SVG portaled into an iframe has that window's classes.
  const m = 'getScreenCTM' in frame ? (frame as SVGGraphicsElement).getScreenCTM() : null;
  if (m) {
    // A flattening matrix has no inverse, and its DOM inverse is all NaN.
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;
  }
  const at = clientToCanvas(frame, clientX, clientY);
  return at && { x: at[0], y: at[1] };
}
