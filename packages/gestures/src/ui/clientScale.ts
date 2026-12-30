import { accumulatedTransformOf, type LinearMap } from './elementTransform';

/** What a client-to-layout conversion reads off an element: any `Element` is one, and an `HTMLElement` also reports its layout size. */
export interface ShownElement {
  getBoundingClientRect(): { left: number; top: number; width?: number; height?: number };
  offsetWidth?: number;
  offsetHeight?: number;
}

/** A layout size along one axis, and whether it is exact or only `offsetWidth`'s whole px. */
interface AxisSize { px: number; exact: boolean }

// A whole-px offset size hides up to half a px; an exact one is off by at most a layout unit (1/64 px) or two.
function axisScale(client: number | undefined, layout: AxisSize): number {
  if (client === undefined || !(layout.px > 0)) return 1;
  return Math.abs(client - layout.px) > (layout.exact ? 1 / 32 : 0.5) ? client / layout.px : 1;
}

type Axis = { size: 'width' | 'height'; sides: readonly ['left', 'right'] | readonly ['top', 'bottom'] };
const X: Axis = { size: 'width', sides: ['left', 'right'] };
const Y: Axis = { size: 'height', sides: ['top', 'bottom'] };

/** `offset`, the whole px layout rounded `el`'s border box to on `axis`, refined to the fraction its computed style
 *  keeps; `offset` alone, not exact, where that style gives no length near it. */
function exactAxis(style: CSSStyleDeclaration | undefined, axis: Axis, offset: number): AxisSize {
  if (!style) return { px: offset, exact: false };
  let px = parseFloat(style.getPropertyValue(axis.size));
  if (style.getPropertyValue('box-sizing') !== 'border-box') {
    for (const side of axis.sides) {
      px += (parseFloat(style.getPropertyValue(`padding-${side}`)) || 0)
        + (parseFloat(style.getPropertyValue(`border-${side}-width`)) || 0);
    }
  }
  return Number.isFinite(px) && Math.abs(px - offset) < 1 ? { px, exact: true } : { px: offset, exact: false };
}

/** An outermost `<svg>`'s border box on `axis`, from its computed size: it has a CSS layout box but no offset sizes.
 *  Unknown (0) where the style gives no length, as jsdom's `auto`. */
function svgAxis(style: CSSStyleDeclaration | undefined, axis: Axis): AxisSize {
  const own = style ? parseFloat(style.getPropertyValue(axis.size)) : Number.NaN;
  if (!Number.isFinite(own)) return { px: 0, exact: false };
  let px = own;
  if (style!.getPropertyValue('box-sizing') !== 'border-box') {
    for (const side of axis.sides) {
      px += (parseFloat(style!.getPropertyValue(`padding-${side}`)) || 0)
        + (parseFloat(style!.getPropertyValue(`border-${side}-width`)) || 0);
    }
  }
  return { px, exact: true };
}

/** Whether `el` is an `<svg>` no other SVG holds: one CSS lays out, though it reports no offset sizes. An inner SVG
 *  element has an owner, and an HTML element has no `ownerSVGElement` at all. */
function isOuterSvg(el: ShownElement): boolean {
  const node = el as Partial<SVGElement>;
  return node.nodeType === 1 && node.ownerSVGElement === null;
}

function styleOf(el: ShownElement): CSSStyleDeclaration | undefined {
  const node = el as Partial<Element>;
  return node.nodeType === 1 ? node.ownerDocument?.defaultView?.getComputedStyle?.(node as Element) : undefined;
}

/** An element's border box as layout sized it, in its own CSS px, and how much ancestor transforms enlarge it on screen. */
export interface ShownLayout {
  /** 0 on an axis whose layout size is unknown. */
  width: number;
  height: number;
  /** As {@link clientScaleOf} answers it: negative on an axis a reflection runs backward. */
  scale: { x: number; y: number };
}

/** Which way `el`'s own axes run on screen: -1 on one a reflection (a `scaleX(-1)`, `scale: -1 1`, a half turn) runs
 *  backward, from the transforms on it and every element it is drawn inside. 1 for an object that is not an element.
 *  An axis a turn lays across the other reads as forward, as a turned box reads as its bounding box. */
function orientationOf(el: ShownElement, transform?: LinearMap): { x: number; y: number } {
  if ((el as Partial<Element>).nodeType !== 1) return { x: 1, y: 1 };
  const m = transform ?? accumulatedTransformOf(el as Element);
  return { x: m[0] < 0 ? -1 : 1, y: m[3] < 0 ? -1 : 1 };
}

/** `el`'s layout size, to the fraction its computed style keeps where that was read, with {@link clientScaleOf}'s scale. */
export function shownLayoutOf(
  el: ShownElement,
  rect: { width?: number; height?: number } = el.getBoundingClientRect(),
  transform?: LinearMap,
): ShownLayout {
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  const client = { x: rect.width, y: rect.height };
  // Offset sizes are whole px, so only the computed style says what layout size a client size is a scale of: a
  // client size equal to its offset can still be scaled, and a zero offset can hide a sub-px box.
  const svg = w === undefined && h === undefined && isOuterSvg(el);
  const measured = svg
    ? client.x !== undefined || client.y !== undefined
    : (w !== undefined && client.x !== undefined) || (h !== undefined && client.y !== undefined);
  const style = measured ? styleOf(el) : undefined;
  const x = svg ? svgAxis(style, X) : exactAxis(style, X, w ?? 0);
  const y = svg ? svgAxis(style, Y) : exactAxis(style, Y, h ?? 0);
  const way = orientationOf(el, transform);
  return { width: x.px, height: y.px, scale: { x: way.x * axisScale(client.x, x), y: way.y * axisScale(client.y, y) } };
}

/**
 * How much ancestor transforms (a `scale()`, a zoomed stage) enlarge `el` on
 * screen, per axis: its client rect over its own layout box, negative on an
 * axis a reflection runs backward (`scaleX(-1)` gives `x: -1`), so a size
 * scales by its absolute value. 1 on an axis whose layout or client size is
 * unknown, as for an element that is not an `HTMLElement` or a `rect` that
 * leaves it out, and 0 on one a transform flattens. A rotated ancestor reads
 * as the scale of its bounding box.
 *
 * Reads the computed transform of `el` and every element it is drawn inside,
 * for the direction.
 */
export function clientScaleOf(
  el: ShownElement,
  rect: { width?: number; height?: number } = el.getBoundingClientRect(),
  transform?: LinearMap,
): { x: number; y: number } {
  return shownLayoutOf(el, rect).scale;
}
