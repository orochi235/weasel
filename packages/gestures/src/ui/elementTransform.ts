import { composedParentOf } from './domNode';

/** A 2D linear map, `[a, b, c, d]`: x' = a·x + c·y, y' = b·x + d·y, as a `DOMMatrix` lays them out. */
export type LinearMap = readonly [number, number, number, number];

/** The map that leaves every vector where it is. */
export const IDENTITY_LINEAR: LinearMap = [1, 0, 0, 1];

/** `m` after `n`: a vector goes through `n`, then `m`. */
export const composeLinear = ([a, b, c, d]: LinearMap, [e, f, g, h]: LinearMap): LinearMap => [
  a * e + c * f,
  b * e + d * f,
  a * g + c * h,
  b * g + d * h,
];

/** An angle as CSS writes one, in radians; NaN where it is not one. */
function radiansOf(angle: string): number {
  const m = /^(-?[\d.]+(?:e-?\d+)?)(deg|rad|turn|grad)?$/.exec(angle.trim());
  if (!m) return Number.NaN;
  const n = parseFloat(m[1] as string);
  switch (m[2]) {
    case 'rad': return n;
    case 'turn': return n * 2 * Math.PI;
    case 'grad': return (n * Math.PI) / 200;
    default: return (n * Math.PI) / 180;
  }
}

/** The computed `rotate` property as a turn in the page's plane; identity for none, and for a turn about the x or y
 *  axis, which tilts rather than turns. */
function rotateOf(css: string | undefined): LinearMap {
  if (!css || css === 'none') return IDENTITY_LINEAR;
  const parts = css.trim().split(/\s+/);
  const angle = parts[parts.length - 1] as string;
  const axis = parts.slice(0, -1).join(' ');
  if (axis && axis !== 'z' && axis !== '0 0 1') return IDENTITY_LINEAR;
  const t = radiansOf(angle);
  if (!Number.isFinite(t)) return IDENTITY_LINEAR;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  return [cos, sin, -sin, cos];
}

/** The computed `scale` property on x and y; identity for none. `scale: -1 1` mirrors as `scaleX(-1)` does. */
function scaleOf(css: string | undefined): LinearMap {
  if (!css || css === 'none') return IDENTITY_LINEAR;
  const factor = (s: string | undefined) =>
    s === undefined ? Number.NaN : s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s);
  const [sx, sy] = css.trim().split(/\s+/);
  const x = factor(sx);
  const y = sy === undefined ? x : factor(sy);
  return Number.isFinite(x) && Number.isFinite(y) ? [x, 0, 0, y] : IDENTITY_LINEAR;
}

/** What {@link elementTransformOf} reads off an element's window. */
interface StyleWindow {
  getComputedStyle?(el: Element): CSSStyleDeclaration;
  DOMMatrixReadOnly?: typeof DOMMatrixReadOnly;
}

/** An element's own CSS transform, its linear part: the individual `rotate` and `scale` properties, then
 *  `transform`, in the order CSS applies them. Identity where it has none, it is in no window, or the page cannot
 *  parse one. */
export function elementTransformOf(el: Element): LinearMap {
  const view = el.ownerDocument?.defaultView as StyleWindow | null | undefined;
  const style = view?.getComputedStyle?.(el);
  if (!style) return IDENTITY_LINEAR;
  const { rotate, scale, transform } = style as Partial<CSSStyleDeclaration>;
  // Most elements carry none of the three, and this runs for every ancestor on a pointer move.
  const plain = (css: string | undefined) => !css || css === 'none';
  if (plain(rotate) && plain(scale) && plain(transform)) return IDENTITY_LINEAR;
  const own = composeLinear(rotateOf(rotate), scaleOf(scale));
  const Matrix = view?.DOMMatrixReadOnly;
  if (plain(transform) || !Matrix) return own;
  try {
    const m = new Matrix(transform);
    return composeLinear(own, [m.a, m.b, m.c, m.d]);
  } catch {
    return own;
  }
}

/** How `el`'s own px map to its document's client px, as the transforms on it and on every element it is drawn
 *  inside compose (its slot, its parent, a shadow root's host), CSS `zoom` and other size changes left out. */
export function accumulatedTransformOf(el: Element): LinearMap {
  let m = elementTransformOf(el);
  for (let up = composedParentOf(el); up; up = composedParentOf(up)) m = composeLinear(elementTransformOf(up), m);
  return m;
}
