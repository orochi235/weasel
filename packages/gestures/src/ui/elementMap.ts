import { accumulatedTransformOf, type LinearMap } from './elementTransform';
import { shownLayoutOf } from './clientScale';

/** The client-space map of an element's border box, in its document. */
export interface ElementMap {
  m: LinearMap;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Maps border-box CSS pixels to client pixels, including ancestor transforms and CSS zoom. Null if flattened. */
export function elementMapOf(el: Element): ElementMap | null {
  const box = el.getBoundingClientRect();
  const t = accumulatedTransformOf(el);
  const { width, height } = shownLayoutOf(el, box, t);
  const horizontal = Math.abs(t[0]) * width + Math.abs(t[2]) * height;
  const vertical = Math.abs(t[1]) * width + Math.abs(t[3]) * height;
  const zoomX = horizontal > 0 ? box.width / horizontal : 1;
  const zoomY = vertical > 0 ? box.height / vertical : 1;
  const m: LinearMap = [t[0] * zoomX, t[1] * zoomY, t[2] * zoomX, t[3] * zoomY];
  const det = m[0] * m[3] - m[1] * m[2];
  if (det === 0 || !Number.isFinite(det)) return null;
  // The bounding box starts at the minimum transformed corner on each axis.
  const left = box.left - Math.min(0, m[0] * width) - Math.min(0, m[2] * height);
  const top = box.top - Math.min(0, m[1] * width) - Math.min(0, m[3] * height);
  return { m, left, top, width, height };
}

/** Convert a client point through a measured element map to border-box CSS pixels. */
export function clientToElement(map: ElementMap, clientX: number, clientY: number): { x: number; y: number } {
  const { m: [a, b, c, d], left: originX, top: originY } = map;
  const x = clientX - originX;
  const y = clientY - originY;
  const det = a * d - b * c;
  return { x: (d * x - c * y) / det, y: (a * y - b * x) / det };
}
