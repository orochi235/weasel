import { tryParseColor } from '@weasel-js/core';
import { type LoupePoint, probeUnderLens } from '@weasel-js/labkit/loupe';
import './loupe.css';
import { PROBE_ATTR } from './trialAt';

/** A color an element shows, and the property it shows it through. */
export interface ColorAt {
  element: Element;
  property: 'color' | 'background-color';
  /** The computed value. */
  value: string;
}

type Rgba = readonly [number, number, number, number];

const CLEAR: Rgba = [0, 0, 0, 0];

/** `top` laid over `under`, each by its alpha. */
function over(top: Rgba, under: Rgba): Rgba {
  const beneath = under[3] * (1 - top[3]);
  const alpha = under[3] === 1 ? 1 : top[3] + beneath;
  if (alpha === 0) return CLEAR;
  const mix = (i: 0 | 1 | 2) => (top[i] * top[3] + under[i] * beneath) / alpha;
  return [mix(0), mix(1), mix(2), alpha];
}

const faded = (c: Rgba, opacity: number): Rgba => [c[0], c[1], c[2], c[3] * opacity];

function opacityOf(style: CSSStyleDeclaration): number {
  const opacity = Number.parseFloat(style.opacity);
  return Number.isNaN(opacity) ? 1 : opacity;
}

/** Whether every layer of a comma-listed property is `initial`; a property the engine does not know counts as unset. */
const isUnset = (style: CSSStyleDeclaration, property: string, initial: string) =>
  style.getPropertyValue(property).split(',').every((v) => v.trim() === '' || v.trim() === initial);

/** Whether an element paints its background: a hidden one does not, though a visible child of it is drawn. */
const paintsBox = (style: CSSStyleDeclaration) =>
  style.display !== 'contents' && style.visibility !== 'hidden' && style.visibility !== 'collapse';

/** Whether an effect changes the colors of everything `style`'s element draws in a way no two colors decide. */
const recolors = (style: CSSStyleDeclaration) =>
  !isUnset(style, 'filter', 'none') || !isUnset(style, 'mask-image', 'none') || !isUnset(style, 'mix-blend-mode', 'normal');

/** Whether anything up to `within` leaves `el` out of the picture, which a hit test does not notice. */
function isFaded(el: Element, within: Element): boolean {
  for (let at: Element | null = el; at; at = at === within ? null : at.parentElement) {
    if (opacityOf(getComputedStyle(at)) === 0) return true;
  }
  return false;
}

/**
 * The elements under a client point inside `within`, topmost first, `within` itself included. Inside a lens the layer takes
 * no pointer, so the hit test runs under labkit's `interior` probe, which stands the lens's interior up for it.
 */
export function stackIn(within: Element, client: LoupePoint): readonly Element[] {
  return probeUnderLens(within, 'interior', () => {
    // Hit testing skips `pointer-events: none`, which still paints: loupe.css stands every element inside up meanwhile.
    const held = within.hasAttribute(PROBE_ATTR);
    within.setAttribute(PROBE_ATTR, '');
    try {
      return (within.ownerDocument.elementsFromPoint?.(client.x, client.y) ?? []).filter((el) => within.contains(el));
    } finally {
      if (!held) within.removeAttribute(PROBE_ATTR);
    }
  });
}

/** The topmost element painted under a client point inside `within`, `within` itself included, of those `stackIn` finds. */
export function topmostIn(within: Element, client: LoupePoint): Element | undefined {
  return stackIn(within, client).find((el) => !isFaded(el, within));
}

/** Elements that draw content of their own, whatever their background. */
const DRAWS = new Set(['img', 'canvas', 'video', 'iframe', 'object', 'embed']);
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Whether `el` draws something of its own over its whole box, text aside. A border or an outline does not count. */
function fills(el: Element): boolean {
  if (DRAWS.has(el.localName) || el.namespaceURI === SVG_NS) return true;
  const style = getComputedStyle(el);
  if (!paintsBox(style)) return false;
  if (!isUnset(style, 'background-image', 'none')) return true;
  return style.backgroundColor.trim() !== '' && tryParseColor(style.backgroundColor)?.[3] !== 0;
}

/** The nearest opaque background color painted from `el` up to `within`, or the first one there that cannot be read. */
function backgroundOf(el: Element, within: Element): { element: Element; value: string } | null {
  for (let at: Element | null = el; at; at = at === within ? null : at.parentElement) {
    const style = getComputedStyle(at);
    const value = style.backgroundColor;
    if (!paintsBox(style) || value.trim() === '') continue;
    const rgba = tryParseColor(value);
    if (!rgba || rgba[3] === 1) return { element: at, value };
  }
  return null;
}

/** The colors text and what lies behind it are drawn in. */
export type PaintedText =
  | { text: Rgba; background: Rgba }
  /** A color on the way that cannot be parsed. */
  | { unreadable: string }
  /** What is drawn depends on something other than colors: an image, a clip, a filter, a mask, or a blend mode. */
  | { undetermined: true };

/**
 * What `el`'s text and the background behind it are drawn in once every element up to `within` is painted: each
 * lays its background color under both, then fades both by its `opacity`. The background is translucent where
 * nothing opaque lies behind the text inside `within`.
 */
export function paintedText(el: Element, within: Element): PaintedText {
  const own = getComputedStyle(el);
  const color = own.getPropertyValue('-webkit-text-fill-color') || own.color;
  const parsed = tryParseColor(color);
  if (!parsed) return { unreadable: color };
  let text: Rgba = parsed;
  let background = CLEAR;
  for (let at: Element | null = el; at; at = at === within ? null : at.parentElement) {
    const style = getComputedStyle(at);
    // It has no box, so no background, opacity, or effect of its own.
    if (style.display === 'contents') continue;
    if (background[3] < 1 && paintsBox(style)) {
      if (!isUnset(style, 'background-image', 'none')) return { undetermined: true };
      const value = style.backgroundColor;
      const under = value.trim() === '' ? CLEAR : tryParseColor(value);
      if (!under) return { unreadable: value };
      if (under[3] > 0 && !isUnset(style, 'background-clip', 'border-box')) return { undetermined: true };
      text = over(text, under);
      background = over(background, under);
    }
    if (recolors(style) || (background[3] < 1 && !isUnset(style, 'backdrop-filter', 'none'))) return { undetermined: true };
    const opacity = opacityOf(style);
    text = faded(text, opacity);
    background = faded(background, opacity);
  }
  return { text, background };
}

const inside = (r: DOMRect, p: LoupePoint) => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;

/** Whether one of `el`'s own text runs is drawn under the point: the text's range rects, not the element's box. */
function textUnder(el: Element, client: LoupePoint): boolean {
  const range = el.ownerDocument.createRange();
  return Array.from(el.childNodes).some((n) => {
    if (n.nodeType !== Node.TEXT_NODE || (n.textContent ?? '').trim() === '') return false;
    range.selectNodeContents(n);
    return Array.from(range.getClientRects()).some((r) => inside(r, client));
  });
}

/**
 * The color under a client point inside `within`: the text's `color` where text is drawn there, else the
 * `background-color` of the first opaque box from the topmost element that paints there up to `within`: a box that
 * paints nothing at the point hides nothing under it. Null over nothing, or where no box up to `within` is opaque. The element is found by hit-testing rather than `caretPositionFromPoint`, which
 * answers only for the topmost layer and so cannot see a story under a lens.
 */
export function colorAt(client: LoupePoint, within: HTMLElement): ColorAt | null {
  const shown = stackIn(within, client).filter((e) => !isFaded(e, within));
  // Where nothing found paints there, the walk up from the topmost reaches what does.
  const el = shown.find((e) => textUnder(e, client) || fills(e)) ?? shown[0];
  if (!el) return null;
  if (textUnder(el, client)) return { element: el, property: 'color', value: getComputedStyle(el).color };
  const bg = backgroundOf(el, within);
  return bg && { ...bg, property: 'background-color' };
}
