import { isElement } from '@weasel-js/gestures';

/** A 2D linear map, `[a, b, c, d]`: x' = a·x + c·y, y' = b·x + d·y, as a `DOMMatrix` lays them out. */
export type Linear = readonly [number, number, number, number];

export const IDENTITY: Linear = [1, 0, 0, 1];

export const times = ([a, b, c, d]: Linear, [e, f, g, h]: Linear): Linear => [
  a * e + c * f,
  b * e + d * f,
  a * g + c * h,
  b * g + d * h,
];

export function isFrame(el: Element): el is HTMLIFrameElement {
  return el.localName === 'iframe' || el.localName === 'frame';
}

/** An angle as CSS writes one, in radians; NaN where it is not one. */
function radiansOf(angle: string): number {
  const m = /^(-?[\d.]+(?:e-?\d+)?)(deg|rad|turn|grad)?$/.exec(angle.trim());
  if (!m) return Number.NaN;
  const n = parseFloat(m[1] as string);
  switch (m[2]) {
    case 'rad':
      return n;
    case 'turn':
      return n * 2 * Math.PI;
    case 'grad':
      return (n * Math.PI) / 200;
    default:
      return (n * Math.PI) / 180;
  }
}

/** The computed `rotate` property as a turn in the page's plane; identity for none, and for a turn about the x or y
 *  axis, which tilts rather than turns. */
function rotateOf(css: string | undefined): Linear {
  if (!css || css === 'none') return IDENTITY;
  const parts = css.trim().split(/\s+/);
  const angle = parts[parts.length - 1] as string;
  const axis = parts.slice(0, -1).join(' ');
  if (axis && axis !== 'z' && axis !== '0 0 1') return IDENTITY;
  const t = radiansOf(angle);
  if (!Number.isFinite(t)) return IDENTITY;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  return [cos, sin, -sin, cos];
}

/** The computed `scale` property on x and y; identity for none. `scale: -1 1` mirrors as `scaleX(-1)` does. */
function scaleOf(css: string | undefined): Linear {
  if (!css || css === 'none') return IDENTITY;
  const factor = (s: string | undefined) =>
    s === undefined ? Number.NaN : s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s);
  const [sx, sy] = css.trim().split(/\s+/);
  const x = factor(sx);
  const y = sy === undefined ? x : factor(sy);
  return Number.isFinite(x) && Number.isFinite(y) ? [x, 0, 0, y] : IDENTITY;
}

/** An element's own CSS transform, its linear part: the individual `rotate` and `scale` properties, then
 *  `transform`, in the order CSS applies them. Identity where it has none or the page cannot parse one. */
export function transformOf(el: Element): Linear {
  const view = el.ownerDocument.defaultView ?? window;
  const style = view.getComputedStyle(el);
  const own = times(rotateOf(style.rotate), scaleOf(style.scale));
  const css = style.transform;
  const Matrix = (view as { DOMMatrixReadOnly?: typeof DOMMatrixReadOnly }).DOMMatrixReadOnly;
  if (!css || css === 'none' || !Matrix) return own;
  try {
    const m = new Matrix(css);
    return times(own, [m.a, m.b, m.c, m.d]);
  } catch {
    return own;
  }
}

/** The element above `el` in the composed tree: its parent, or the host of the shadow root it sits in. */
export function composedParent(el: Element): Element | null {
  const parent = el.parentNode;
  // Duck-typed: inside a frame, a parent is that frame's window's Element.
  return isElement(parent) ? parent : ((parent as ShadowRoot | null)?.host ?? null);
}

/** How `el`'s own px map to its document's client px: the transforms on it and every ancestor, composed. */
function accumulatedTransform(el: Element): Linear {
  let m = transformOf(el);
  for (let up = composedParent(el); up; up = composedParent(up)) m = times(transformOf(up), m);
  return m;
}

/** How an element's own px map to its document's client px. */
export interface ElementMap {
  /** The linear part. */
  m: Linear;
  /** Where the element's own (0, 0), its border box's top left, is drawn. */
  left: number;
  top: number;
}

/** How `el`'s own px, from its border box's top left, map to its document's client px: its accumulated transform,
 *  with whatever the transforms leave of its drawn size (CSS `zoom`) scaling each axis, and where its top left is
 *  drawn, so a mirrored or turned element is met where it is drawn. Null where the map cannot be undone. */
export function elementMapOf(el: HTMLElement): ElementMap | null {
  const box = el.getBoundingClientRect();
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const corners = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ] as const;
  const t = accumulatedTransform(el);
  const mapped = (m: Linear) =>
    corners.map(([cx, cy]) => [m[0] * cx + m[2] * cy, m[1] * cx + m[3] * cy]);
  const span = (m: Linear, axis: 0 | 1) => {
    const v = mapped(m).map((p) => p[axis] as number);
    return { min: Math.min(...v), size: Math.max(...v) - Math.min(...v) };
  };
  const rest = [span(t, 0).size, span(t, 1).size].map((size, axis) => {
    const drawn = axis === 0 ? box.width : box.height;
    return size > 0 ? drawn / size : 1;
  }) as [number, number];
  const m: Linear = [t[0] * rest[0], t[1] * rest[1], t[2] * rest[0], t[3] * rest[1]];
  const det = m[0] * m[3] - m[1] * m[2];
  if (det === 0 || !Number.isFinite(det)) return null;
  // The box's top left is where the transformed border box reaches least on each axis.
  return { m, left: box.left - span(m, 0).min, top: box.top - span(m, 1).min };
}

/** `el`'s content box in its own px: inside its border and padding. For a frame, where its document's client px
 *  start; for a canvas, what its bitmap is fitted into. */
export function contentOf(el: HTMLElement): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const style = (el.ownerDocument.defaultView ?? window).getComputedStyle(el);
  const pad = (side: string) => parseFloat(style.getPropertyValue(`padding-${side}`)) || 0;
  return {
    x: el.clientLeft + pad('left'),
    y: el.clientTop + pad('top'),
    width: Math.max(0, el.clientWidth - pad('left') - pad('right')),
    height: Math.max(0, el.clientHeight - pad('top') - pad('bottom')),
  };
}

/** Where a point in `frame`'s document's client px is drawn in the client px of the document holding `frame`.
 *  Null where the frame is drawn with no area. */
export function outOfFrame(
  frame: HTMLIFrameElement,
  x: number,
  y: number,
): { x: number; y: number } | null {
  const map = elementMapOf(frame);
  if (!map) return null;
  const { m } = map;
  const offset = contentOf(frame);
  const lx = x + offset.x;
  const ly = y + offset.y;
  return { x: m[0] * lx + m[2] * ly + map.left, y: m[1] * lx + m[3] * ly + map.top };
}

/** `frame` and each frame it lies in, innermost first, out to the one `outer` holds. */
export function framesTo(frame: HTMLIFrameElement, outer: Document): HTMLIFrameElement[] {
  const holder =
    frame.ownerDocument === outer ? null : frame.ownerDocument.defaultView?.frameElement;
  return holder && isFrame(holder) ? [frame, ...framesTo(holder, outer)] : [frame];
}
