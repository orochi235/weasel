import { isElement } from '@weasel-js/gestures';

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

/** A 2D linear map, `[a, b, c, d]`: x' = a·x + c·y, y' = b·x + d·y, as a `DOMMatrix` lays them out. */
type Linear = readonly [number, number, number, number];

const IDENTITY: Linear = [1, 0, 0, 1];

const times = ([a, b, c, d]: Linear, [e, f, g, h]: Linear): Linear => [
  a * e + c * f,
  b * e + d * f,
  a * g + c * h,
  b * g + d * h,
];

/** An element's own CSS transform, its linear part; identity where it has none or the page cannot parse one. */
function transformOf(el: Element): Linear {
  const view = el.ownerDocument.defaultView ?? window;
  const css = view.getComputedStyle(el).transform;
  const Matrix = (view as { DOMMatrixReadOnly?: typeof DOMMatrixReadOnly }).DOMMatrixReadOnly;
  if (!css || css === 'none' || !Matrix) return IDENTITY;
  try {
    const m = new Matrix(css);
    return [m.a, m.b, m.c, m.d];
  } catch {
    return IDENTITY;
  }
}

/** The element above `el` in the composed tree: its parent, or the host of the shadow root it sits in. */
function composedParent(el: Element): Element | null {
  const parent = el.parentNode;
  // Duck-typed: inside a frame, a parent is that frame's window's Element.
  return isElement(parent) ? parent : ((parent as ShadowRoot | null)?.host ?? null);
}

/** How `frame`'s own px map to its document's client px: the transforms on it and every ancestor, composed. */
function accumulatedTransform(frame: Element): Linear {
  let m = transformOf(frame);
  for (let el = composedParent(frame); el; el = composedParent(el)) m = times(transformOf(el), m);
  return m;
}

/** Where a client point lands in `frame`'s own px, from its border box's top left, and how much it is scaled on each
 *  axis: through the inverse of the frame's accumulated transform, so a mirrored or turned frame is met where it is
 *  drawn. Where the transforms account for less than the frame's drawn size (CSS `zoom`), the rest scales each axis. */
function intoFrameBox(
  frame: HTMLIFrameElement,
  x: number,
  y: number,
): { x: number; y: number; scale: { x: number; y: number } } | null {
  const box = frame.getBoundingClientRect();
  const w = frame.offsetWidth;
  const h = frame.offsetHeight;
  const corners = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ] as const;
  const t = accumulatedTransform(frame);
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
  const dx = x - (box.left - span(m, 0).min);
  const dy = y - (box.top - span(m, 1).min);
  return {
    x: (m[3] * dx - m[2] * dy) / det,
    y: (m[0] * dy - m[1] * dx) / det,
    scale: { x: Math.hypot(m[0], m[1]), y: Math.hypot(m[2], m[3]) },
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
    const style = (frame.ownerDocument.defaultView ?? window).getComputedStyle(frame);
    const x = local.x - frame.clientLeft - parseFloat(style.paddingLeft);
    const y = local.y - frame.clientTop - parseFloat(style.paddingTop);
    const inner = doc.elementFromPoint(x, y);
    if (!inner) break;
    const scale = { x: at.scale.x * local.scale.x, y: at.scale.y * local.scale.y };
    at = { el: inner, x, y, scale };
  }
  return at;
}
