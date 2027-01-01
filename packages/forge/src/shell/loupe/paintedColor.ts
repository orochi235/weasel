import { tryParseColor } from '@weasel-js/core';
import { composedParentOf } from '@weasel-js/gestures';
import { type LoupePoint, probeUnderLens } from '@weasel-js/labkit/loupe';
import { createPart } from '@weasel-js/registry';
import './loupe.css';
import { PROBE_ATTR } from './trialAt';

/** A color an element shows, and the property it shows it through. */
export interface ColorAt {
  element: Element;
  /** Text's paint is its `-webkit-text-fill-color` where that differs from its `color`. */
  property: 'color' | '-webkit-text-fill-color' | 'background-color';
  /** The computed value. */
  value: string;
}

/** The topmost paint at a point is one no color decides: an image, a gradient, a replaced or SVG element, a clipped background. */
export interface Undetermined {
  element: Element;
  undetermined: true;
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

/** Whether an element draws what is its own: a hidden one does not, though a visible child of it is drawn. */
const isShown = (style: CSSStyleDeclaration) => style.visibility !== 'hidden' && style.visibility !== 'collapse';

/** Whether an element paints its background: one with no box has none. */
const paintsBox = (style: CSSStyleDeclaration) => style.display !== 'contents' && isShown(style);

/** Whether an effect changes the colors of everything `style`'s element draws in a way no two colors decide. */
const recolors = (style: CSSStyleDeclaration) =>
  !isUnset(style, 'filter', 'none') || !isUnset(style, 'mask-image', 'none') || !isUnset(style, 'mix-blend-mode', 'normal');

/** Whether `el` is drawn inside `within`, `within` itself included, looking out through every shadow root on the way. */
function isIn(within: Element, el: Element): boolean {
  for (let at: Element | null = el; at; at = composedParentOf(at)) if (at === within) return true;
  return false;
}

/** What `el` and the boxes around it up to `within` do to what it paints. */
interface Context {
  /** Something on the way has `opacity: 0`, which leaves `el` out of the picture though a hit test still finds it. */
  readonly faded: boolean;
  /** The elements on the way that paint what is inside them as a group, through an opacity or an effect, outermost first. */
  readonly groups: readonly Element[];
}

const TOP: Context = { faded: false, groups: [] };

/** Each element's `Context` inside `within`, read once per element for one reading. */
function contextsIn(within: Element): (el: Element) => Context {
  const memo = new Map<Element, Context>();
  const contextOf = (el: Element): Context => {
    const held = memo.get(el);
    if (held) return held;
    const parent = el === within ? null : composedParentOf(el);
    const outer = parent ? contextOf(parent) : TOP;
    const style = getComputedStyle(el);
    let got = outer;
    // A `display: contents` element has no box, so no opacity or effect of its own.
    if (style.display !== 'contents') {
      const opacity = opacityOf(style);
      const groups = opacity < 1 || recolors(style) || !isUnset(style, 'backdrop-filter', 'none') ? [...outer.groups, el] : outer.groups;
      got = { faded: outer.faded || opacity === 0, groups };
    }
    memo.set(el, got);
    return got;
  };
  return contextOf;
}

/** What a shadow root takes in while a probe hit-tests inside it: loupe.css's rule cannot reach into its tree. */
const probeSheets = createPart((doc: Document): CSSStyleSheet | null => {
  const Sheet = doc.defaultView?.CSSStyleSheet;
  if (!Sheet) return null;
  try {
    const sheet = new Sheet();
    sheet.replaceSync('* { pointer-events: auto !important; }');
    return sheet;
  } catch {
    return null;
  }
});

/** Undoes what standing a tree up for a hit test changed, each exactly as it was. */
type Restore = () => void;

/**
 * Stands every element in `tree` up for a hit test: an inline `pointer-events: … !important` beats any stylesheet,
 * so it is taken out of the element's `style` attribute, which `Restore` puts back as it was, character for character.
 */
function liftInline(tree: Element | ShadowRoot): Restore {
  const lifted: [HTMLElement, string | null][] = [];
  const all = tree.querySelectorAll<HTMLElement>('[style*="pointer-events" i]');
  for (const el of tree.nodeType === Node.ELEMENT_NODE ? [tree as HTMLElement, ...all] : all) {
    if (el.style.getPropertyPriority('pointer-events') !== 'important') continue;
    lifted.push([el, el.getAttribute('style')]);
    el.style.removeProperty('pointer-events');
  }
  return () => {
    for (const [el, style] of lifted) {
      if (style === null) el.removeAttribute('style');
      else el.setAttribute('style', style);
    }
  };
}

/** Stands a shadow root's tree up for a hit test, as loupe.css does the document's, through a sheet it adopts meanwhile. */
function standUp(root: ShadowRoot): Restore {
  const sheet = probeSheets(root.ownerDocument);
  // A copy: the property answers the live list, which the assignment below changes.
  const adopted = root.adoptedStyleSheets ? [...root.adoptedStyleSheets] : null;
  if (sheet && adopted) root.adoptedStyleSheets = [...adopted, sheet];
  const inline = liftInline(root);
  return () => {
    inline();
    if (sheet && adopted) root.adoptedStyleSheets = adopted;
  };
}

/**
 * The elements under a client point inside `within`, topmost first, `within` itself included. Inside a lens the layer takes
 * no pointer, so the hit test runs under labkit's `interior` probe, which stands the lens's interior up for it. A hit
 * with an open shadow root is preceded by what its root holds there, as labkit's `elementsBeneath` finds them; a closed
 * root is not reached.
 */
export function stackIn(within: Element, client: LoupePoint): readonly Element[] {
  return probeUnderLens(within, 'interior', () => {
    // Hit testing skips `pointer-events: none`, which still paints: loupe.css stands every element inside up meanwhile.
    const held = within.hasAttribute(PROBE_ATTR);
    within.setAttribute(PROBE_ATTR, '');
    const restores = [liftInline(within)];
    try {
      const out: Element[] = [];
      const seen = new Set<Element>();
      const visit = (hits: readonly Element[]): void => {
        for (const hit of hits) {
          if (seen.has(hit) || !isIn(within, hit)) continue;
          seen.add(hit);
          const root = hit.shadowRoot;
          if (root) {
            restores.push(standUp(root));
            // A root's hit test also answers the outer page's elements, and the host itself: keep only what is inside it.
            visit((root.elementsFromPoint?.(client.x, client.y) ?? []).filter((h) => h !== hit && root.contains(h)));
          }
          out.push(hit);
        }
      };
      visit(within.ownerDocument.elementsFromPoint?.(client.x, client.y) ?? []);
      return out;
    } finally {
      for (const restore of restores.reverse()) restore();
      if (!held) within.removeAttribute(PROBE_ATTR);
    }
  });
}

/** The topmost element painted under a client point inside `within`, `within` itself included, of those `stackIn` finds. */
export function topmostIn(within: Element, client: LoupePoint): Element | undefined {
  const contextOf = contextsIn(within);
  return stackIn(within, client).find((el) => !contextOf(el).faded);
}

/** What one element paints at a point: its text or its box. A color that does not parse has a null `rgba`. */
type Painted =
  | { kind: 'text'; property: 'color' | '-webkit-text-fill-color'; value: string; rgba: Rgba | null }
  | { kind: 'background'; value: string; rgba: Rgba | null }
  /** Something no color decides: an image, a gradient, a replaced or SVG element, or a clipped background. */
  | { kind: 'undetermined' };

/** One thing painted at a point, by which element, inside which groups. */
export type Paint = Painted & { element: Element; groups: readonly Element[] };

/** Elements that draw content of their own, whatever their background. */
const DRAWS = new Set(['img', 'canvas', 'video', 'iframe', 'object', 'embed']);
const SVG_NS = 'http://www.w3.org/2000/svg';

const inside = (r: DOMRect, p: LoupePoint) => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
const anyUnder = (range: Range, p: LoupePoint) => Array.from(range.getClientRects()).some((r) => inside(r, p));

/** Whether a glyph of one of `el`'s own text runs is drawn under the point: a word's rects, not the run's or the element's box. */
function textUnder(el: Element, client: LoupePoint): boolean {
  const range = el.ownerDocument.createRange();
  for (const n of Array.from(el.childNodes)) {
    if (n.nodeType !== Node.TEXT_NODE) continue;
    // The whole run first, which most points miss; then its words, since its spaces paint nothing.
    range.selectNodeContents(n);
    if (!anyUnder(range, client)) continue;
    for (const word of (n.textContent ?? '').matchAll(/\S+/g)) {
      range.setStart(n, word.index);
      range.setEnd(n, word.index + word[0].length);
      if (anyUnder(range, client)) return true;
    }
  }
  return false;
}

/** `el`'s text where a glyph of it is drawn under the point, in the color that paints it, unless that is transparent. */
function textPaint(el: Element, style: CSSStyleDeclaration, client: LoupePoint): Painted | null {
  const fill = style.getPropertyValue('-webkit-text-fill-color').trim();
  const property = fill !== '' && fill !== style.color ? '-webkit-text-fill-color' : 'color';
  const value = property === 'color' ? style.color : fill;
  const rgba = tryParseColor(value);
  if (rgba?.[3] === 0 || !textUnder(el, client)) return null;
  return { kind: 'text', property, value, rgba };
}

/** What `el`'s own box paints at a point it is hit at, or null for nothing a color shows. A border or an outline does not count. */
function boxPaint(el: Element, style: CSSStyleDeclaration): Painted | null {
  // The outer `<svg>` is a box like any other; a shape inside it is drawn in a fill or stroke no CSS color names.
  if (DRAWS.has(el.localName) || (el.namespaceURI === SVG_NS && el.localName !== 'svg')) return { kind: 'undetermined' };
  if (!paintsBox(style)) return null;
  if (!isUnset(style, 'background-image', 'none')) return { kind: 'undetermined' };
  const value = style.backgroundColor;
  if (value.trim() === '') return null;
  const rgba = tryParseColor(value);
  if (rgba?.[3] === 0) return null;
  if (!isUnset(style, 'background-clip', 'border-box')) return { kind: 'undetermined' };
  return { kind: 'background', value, rgba };
}

/**
 * Everything painted at a client point inside `within`, topmost first: each element `stackIn` finds contributes its own
 * text, where a glyph of it is under the point, above its own background. A box is only counted where the hit test
 * finds it, which respects its rounded corners and its ancestors' clips; a sibling under it is counted as well as an
 * ancestor. Nothing transparent is listed, and nothing an `opacity: 0` on the way leaves out.
 */
export function paintsAt(within: Element, client: LoupePoint): readonly Paint[] {
  const contextOf = contextsIn(within);
  const out: Paint[] = [];
  for (const element of stackIn(within, client)) {
    const { faded: gone, groups } = contextOf(element);
    if (gone) continue;
    const style = getComputedStyle(element);
    const text = isShown(style) ? textPaint(element, style, client) : null;
    if (text) out.push({ ...text, element, groups });
    const box = boxPaint(element, style);
    if (box) out.push({ ...box, element, groups });
  }
  return out;
}

/**
 * How the color at a client point inside `within` is declared: the topmost paint there, as declared and with its own
 * alpha. Text is named by the property that paints it, a box by its `background-color`; a translucent one is named
 * over whatever it covers, never passed for it. Undetermined where that paint is an image, a gradient, or another no
 * color decides, and null over nothing painted. The paints are found by hit-testing rather than `caretPositionFromPoint`,
 * which answers only for the topmost layer and so cannot see a story under a lens.
 */
export function colorAt(client: LoupePoint, within: HTMLElement): ColorAt | Undetermined | null {
  const top = paintsAt(within, client)[0];
  if (!top) return null;
  if (top.kind === 'undetermined') return { element: top.element, undetermined: true };
  return { element: top.element, property: top.kind === 'text' ? top.property : 'background-color', value: top.value };
}

/** What a composite of paints came to, or why it cannot be told. */
type Composite = { rgba: Rgba } | { unreadable: string } | { undetermined: true };

const UNKNOWN: Composite = { undetermined: true };

/** `top` laid over `under`: an opaque color hides whatever is not known beneath it. */
function lay(top: Composite, under: Composite): Composite {
  if (!('rgba' in top)) return top;
  if (!('rgba' in under)) return top.rgba[3] === 1 ? top : under;
  return { rgba: over(top.rgba, under.rgba) };
}

function shownBy(paint: Paint): Composite {
  if (paint.kind === 'undetermined') return UNKNOWN;
  return paint.rgba ? { rgba: paint.rgba } : { unreadable: paint.value };
}

/** A group's content once its own opacity and effects apply to it. */
function closed(group: Element, content: Composite): Composite {
  const style = getComputedStyle(group);
  if (recolors(style)) return UNKNOWN;
  if (!('rgba' in content)) return content;
  const rgba = faded(content.rgba, opacityOf(style));
  // A backdrop filter changes what shows through the group, which matters only where the group, faded, lets any through.
  return rgba[3] < 1 && !isUnset(style, 'backdrop-filter', 'none') ? UNKNOWN : { rgba };
}

/**
 * `paints`, topmost first, drawn from the bottom up over nothing: each group, the paints under one element with an
 * opacity or an effect, is drawn on its own and then faded or found undetermined as a whole. A stacking context keeps
 * its group's paints together in the order, so a group closes once a paint outside it comes up.
 */
function composite(paints: readonly Paint[], relativeTo: readonly Element[] = TOP.groups, end = paints.length): Composite {
  const open: { group: Element | null; content: Composite }[] = [{ group: null, content: { rgba: CLEAR } }];
  const close = () => {
    const { group, content } = open.pop()!;
    const parent = open.at(-1)!;
    parent.content = lay(closed(group!, content), parent.content);
  };
  for (let i = end - 1; i >= 0; i -= 1) {
    const paint = paints[i] as Paint;
    let outer = 0;
    while (outer < relativeTo.length && paint.groups[outer] === relativeTo[outer]) outer += 1;
    let shared = outer;
    while (shared < paint.groups.length && open[shared - outer + 1]?.group === paint.groups[shared]) shared += 1;
    while (open.length > shared - outer + 1) close();
    for (const group of paint.groups.slice(shared)) open.push({ group, content: { rgba: CLEAR } });
    const top = open.at(-1)!;
    top.content = lay(shownBy(paint), top.content);
  }
  while (open.length > 1) close();
  return open[0]!.content;
}

/** The colors text and what lies behind it are drawn in. */
export type PaintedText =
  | { element: Element; text: Rgba; background: Rgba }
  /** A color on the way that cannot be parsed. */
  | { unreadable: string }
  /** What is drawn depends on something other than colors: an image, a clip, a filter, a mask, or a blend mode. */
  | { undetermined: true };

/**
 * What the topmost text in `paints` and the background behind it are drawn in, each composited with everything else
 * listed, from the bottom up: the background is everything but the text, and a translucent paint over the text lies
 * over both. Null where no text is listed, or where what lies over it hides it. The background is translucent where
 * nothing opaque lies behind the text.
 */
export function paintedText(paints: readonly Paint[]): PaintedText | null {
  const at = paints.findIndex((p) => p.kind === 'text');
  const text = paints[at];
  if (!text || text.kind !== 'text') return null;
  if (!text.rgba) return { unreadable: text.value };
  const cover = composite(paints, text.groups, at);
  if (!('rgba' in cover)) return cover;
  if (cover.rgba[3] === 1) return null;
  const drawn = composite(paints);
  const background = composite(paints.filter((p) => p !== text));
  if (!('rgba' in drawn)) return drawn;
  if (!('rgba' in background)) return background;
  return { element: text.element, text: drawn.rgba, background: background.rgba };
}
