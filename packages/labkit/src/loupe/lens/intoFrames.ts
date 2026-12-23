import { isElement } from '@weasel-js/gestures';
import type { LoupePoint } from './lensTypes';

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

/** How `frame`'s own px, from its border box's top left, map to its document's client px: the frame's accumulated
 *  transform, with whatever the transforms leave of the frame's drawn size (CSS `zoom`) scaling each axis, and where
 *  its top left is drawn. Null where the map cannot be undone. */
function frameMapOf(frame: HTMLIFrameElement): { m: Linear; left: number; top: number } | null {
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
  return { m, left: box.left - span(m, 0).min, top: box.top - span(m, 1).min };
}

/** `frame`'s viewport in the frame's own px: inside its border and padding, where its document's client px start. */
function contentOf(frame: HTMLIFrameElement): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const style = (frame.ownerDocument.defaultView ?? window).getComputedStyle(frame);
  const pad = (side: string) => parseFloat(style.getPropertyValue(`padding-${side}`)) || 0;
  return {
    x: frame.clientLeft + pad('left'),
    y: frame.clientTop + pad('top'),
    width: Math.max(0, frame.clientWidth - pad('left') - pad('right')),
    height: Math.max(0, frame.clientHeight - pad('top') - pad('bottom')),
  };
}

/** Where a client point lands in `frame`'s document's client px, and how much it is scaled on each axis: through the
 *  inverse of {@link frameMapOf}, so a mirrored or turned frame is met where it is drawn. */
function intoFrameBox(
  frame: HTMLIFrameElement,
  x: number,
  y: number,
): { x: number; y: number; scale: { x: number; y: number } } | null {
  const map = frameMapOf(frame);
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

/** Where a point in `frame`'s document's client px is drawn in the client px of the document holding `frame`: the
 *  inverse of the step {@link intoFrames} takes into a frame. Null where the frame is drawn with no area. */
export function outOfFrame(frame: HTMLIFrameElement, x: number, y: number): LoupePoint | null {
  const map = frameMapOf(frame);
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
