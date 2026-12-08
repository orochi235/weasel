/** What a client-to-layout conversion reads off an element: any `Element` is one, and an `HTMLElement` also reports its layout size. */
export interface ShownElement {
  getBoundingClientRect(): { left: number; top: number; width?: number; height?: number };
  offsetWidth?: number;
  offsetHeight?: number;
}

// An unscaled box can measure a hair off its layout size, which would otherwise read as a scale a hair off 1.
function axisScale(client: number | undefined, layout: number): number {
  return client !== undefined && layout > 0 && Math.abs(client - layout) > 0.5 ? client / layout : 1;
}

type Axis = { size: 'width' | 'height'; sides: readonly ['left', 'right'] | readonly ['top', 'bottom'] };
const X: Axis = { size: 'width', sides: ['left', 'right'] };
const Y: Axis = { size: 'height', sides: ['top', 'bottom'] };

/** `offset`, the whole px layout rounded `el`'s border box to on `axis`, refined to the fraction its computed style
 *  keeps; `offset` alone where that style gives no length near it. */
function exactAxis(style: CSSStyleDeclaration | undefined, axis: Axis, offset: number): number {
  if (!style || offset <= 0) return offset;
  let px = parseFloat(style.getPropertyValue(axis.size));
  if (style.getPropertyValue('box-sizing') !== 'border-box') {
    for (const side of axis.sides) {
      px += (parseFloat(style.getPropertyValue(`padding-${side}`)) || 0)
        + (parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0);
    }
  }
  return Number.isFinite(px) && Math.abs(px - offset) < 1 ? px : offset;
}

function styleOf(el: ShownElement): CSSStyleDeclaration | undefined {
  const node = el as Partial<Element>;
  return node.nodeType === 1 ? node.ownerDocument?.defaultView?.getComputedStyle?.(node as Element) : undefined;
}

/**
 * How much ancestor transforms (a `scale()`, a zoomed stage) enlarge `el` on
 * screen, per axis: its client rect over its own layout box. 1 on an axis
 * whose layout or client size is unknown, as for an element that is not an
 * `HTMLElement` or a `rect` that leaves it out, and 0 on one a transform
 * flattens. A rotated ancestor reads
 * as the scale of its bounding box.
 */
export function clientScaleOf(
  el: ShownElement,
  rect: { width?: number; height?: number } = el.getBoundingClientRect(),
): { x: number; y: number } {
  const w = el.offsetWidth ?? 0;
  const h = el.offsetHeight ?? 0;
  const client = { x: rect.width, y: rect.height };
  // Only a box a transform shows at another size needs its exact layout size.
  const scaled = Math.abs((client.x ?? w) - w) > 0.5 || Math.abs((client.y ?? h) - h) > 0.5;
  const style = scaled && (w > 0 || h > 0) ? styleOf(el) : undefined;
  return { x: axisScale(client.x, exactAxis(style, X, w)), y: axisScale(client.y, exactAxis(style, Y, h)) };
}
