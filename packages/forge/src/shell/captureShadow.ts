import { type BareElement, type Baselines, bareOf, differing, SHAPE_COLORS, type StyleSample } from './captureBaseline';
import { FLAT } from './captureFlat';
import { followingColor, heldStyle, localDisplacement, writeAll } from './captureMeasure';
import { restatePseudos } from './capturePseudos';
import { controlStandIn, fillStandIn, isScrolledTextarea, scrollbarsOf } from './captureControls';
import { keepLive } from './captureLive';
import { copyFileInput, drawFileInput, fileButtonColor } from './captureFile';
import { copyMedia } from './captureReplaced';
import { generatedScrollInsets, holdsFixed, keepScroll, keepStuck, type Shown } from './captureScroll';
import { stickyPseudoOffset } from './captureStickyPseudo';
import { inTopLayer, topLayerOrder } from './captureTopLayer';

/** What a copy is made with, and the rules it needs beside its inlined styles: each pseudo-element an element showed. */
interface Capture {
  rules: string[];
  next: number;
  baselines: Baselines;
  host: HTMLElement;
  /** The document the copies are made in: one with no window, where a custom element's tag runs none of its code. */
  inert: Document;
  /** An element whose copy the caller lays out unscrolled, with all its content showing. */
  unscrolled: Element | null;
  shownBy: Map<Element, Shown>;
  /** The copy of each element copied. */
  copies: Map<Element, Element>;
  /** Each modal and open popover met, which the picture paints over the rest rather than in its place. */
  topLayer: Element[];
}

/** Elements that show nothing of their own, and whose rules, if any, are restated on what they style. */
const UNSHOWN = new Set(['style', 'link', 'script', 'template']);
const MARK = 'data-fg-shadow';
/** Over anything a story can stack; those that share it paint in tree order. */
const ON_TOP = { 'z-index': '2147483647' };
/**
 * Copies the composed story, writing on each element what it computes live, since a picture's document lacks what its
 * rules matched by (the root, siblings of the story's ancestors) and measures them by its own size. Each scrolled
 * element's content is shown where its scroll offset left it, but `unscrolled`'s. The styles and `rules` are written as
 * `baselines` settles.
 */
export function copyCapture(
  source: HTMLElement,
  baselines: Baselines,
  unscrolled: Element | null = null,
): { copy: HTMLElement; copies: ReadonlyMap<Element, Element>; rules: readonly string[] } {
  const capture: Capture = { rules: [], next: 0, baselines, host: source, unscrolled, shownBy: new Map(), copies: new Map(), topLayer: [], inert: source.ownerDocument.implementation.createHTMLDocument('') };
  const copy = copyVisual(source, capture.inert) as HTMLElement;
  copyElement(source, copy, source.parentElement ?? source, capture);
  copyTopLayer(source, copy, capture);
  return { copy, copies: capture.copies, rules: capture.rules };
}

function copyVisual(el: Element, inert: Document): Element {
  return copyFileInput(el, inert) ?? copyMedia(el, inert) ?? inert.importNode(el, false);
}

function copyElement(el: Element, out: Element, parent: Element, capture: Capture, fixedByAncestor = false): void {
  const shadow = el.shadowRoot;
  capture.copies.set(el, out);
  restate(el, parent, out, capture);
  const style = getComputedStyle(el);
  if (el !== capture.host && !fixedByAncestor && style.position === 'fixed' && 'style' in out) {
    writeAll(out as HTMLElement, { ...heldStyle(el, capture.host), position: 'fixed' });
  }
  const holds = fixedByAncestor || holdsFixed(el, style);
  const assigned = el instanceof HTMLSlotElement ? el.assignedNodes() : [];
  const children = el.localName !== out.localName ? [] : assigned.length ? assigned : Array.from((shadow ?? el).childNodes);
  const pairs: [Element, Element][] = [];
  for (const child of children) {
    if (child.nodeType !== Node.ELEMENT_NODE) {
      const clone = capture.inert.importNode(child, false);
      out.append(clone);
      continue;
    }
    const element = child as Element;
    if (UNSHOWN.has(element.localName)) continue;
    if (inTopLayer(element)) {
      capture.topLayer.push(element);
      continue;
    }
    if (isScrolledTextarea(element)) {
      const box = controlStandIn(element);
      out.append(box);
      pairs.push([element, box]);
      restate(element, el, box, capture);
      fillStandIn(element, box);
      continue;
    }
    const clone = copyVisual(element, capture.inert);
    out.append(clone);
    pairs.push([element, clone]);
    copyElement(element, clone, el, capture, holds);
  }
  capture.shownBy.set(el, pairs);
  const pseudoHost = el === capture.unscrolled || el.localName === 'input' ? out : keepScroll(el, out, capture.shownBy);
  if (el === capture.unscrolled) keepStuck(el, capture.shownBy);
  if ('style' in out) {
    const rule = (selector: string, body: string) => void capture.rules.push(`${selector}{${body}}`);
    const mark = () => `[${MARK}="${markOf(pseudoHost, capture)}"]`;
    const file = out.localName === 'fg-file' && el.localName === 'input' ? drawFileInput(el as HTMLInputElement, out as HTMLElement) : null;
    if (file) {
      file.setAttribute(FLAT, '');
      const buttonMark = () => `[${MARK}="${markOf(file, capture)}"]`;
      restatePseudos(el, capture.baselines, rule, buttonMark);
      rule(`[${FLAT}]${buttonMark()}::file-selector-button`, `color:${fileButtonColor(el)} !important`);
    } else {
      restatePseudos(el, capture.baselines, rule, mark);
    }
    keepGeneratedPositions(el, capture, holds, rule, mark);
  }
  keepLive(el, out);
}

function keepGeneratedPositions(
  el: Element,
  { host, unscrolled }: Capture,
  held: boolean,
  rule: (selector: string, body: string) => void,
  mark: () => string,
): void {
  for (const name of ['::before', '::after'] as const) {
    const style = getComputedStyle(el, name);
    if (style.content === 'none' || style.content === 'normal') continue;
    const sticky = stickyPseudoOffset(el, name, style, unscrolled);
    if (sticky !== undefined) {
      rule(`[${FLAT}]${mark()}[${MARK}]${name}`, `position:relative !important;isolation:isolate !important;inset:${sticky} !important`);
    } else {
      const inset = !held && style.position === 'fixed'
        ? fixedPseudoInsets(style, host)
        : generatedScrollInsets(el, style, unscrolled);
      if (inset !== undefined) rule(`[${FLAT}]${mark()}[${MARK}]${name}`, `inset:${inset} !important`);
    }
  }
}

function fixedPseudoInsets(style: CSSStyleDeclaration, host: HTMLElement): string {
  const rect = host.getBoundingClientRect();
  const [x, y] = [rect.left + host.clientLeft, rect.top + host.clientTop];
  const viewport = host.ownerDocument.documentElement;
  const edge = (value: string, offset: number) => value === 'auto' ? 'auto' : `calc(${value} + ${offset}px)`;
  return [
    edge(style.top, -y),
    edge(style.right, x + host.clientWidth - viewport.clientWidth),
    edge(style.bottom, y + host.clientHeight - viewport.clientHeight),
    edge(style.left, -x),
  ].join(' ');
}

/**
 * Paints the top layer, which only a live document has, over `out`, the copy of the story `host`: each element where it stands live, above a stand-in for its backdrop.
 */
function copyTopLayer(host: HTMLElement, out: Element, capture: Capture): void {
  const copies = new Map<Element, HTMLElement>();
  // One inside another is met, and added, as the outer one is copied.
  for (const el of capture.topLayer) {
    const copy = copyVisual(el, capture.inert) as HTMLElement;
    copies.set(el, copy);
    copyElement(el, copy, host, capture);
  }
  for (const el of topLayerOrder(capture.topLayer)) {
    const copy = copies.get(el)!;
    writeAll(copy, { ...heldStyle(el, host), ...ON_TOP });
    const backdrop = backdropOf(el, host, capture);
    out.append(...(backdrop ? [backdrop] : []), copy);
  }
}

/** The visible part of the backdrop, at its live position in the window. */
function backdropOf(el: Element, host: HTMLElement, { baselines, inert }: Capture): Element | undefined {
  const live = baselines.sample(el, '::backdrop');
  if (!live.size || live.get('display') === 'none') return undefined;
  const clip = inert.createElement('fg-backdrop-clip');
  const box = inert.createElement('fg-top-backdrop');
  clip.setAttribute(FLAT, '');
  box.setAttribute(FLAT, '');
  writeAll(clip, { position: 'absolute', inset: '0', overflow: 'clip', ...ON_TOP });
  const { bounds, spread } = backdropBounds(el, host);
  writeAll(box, { ...bounds, position: 'absolute', margin: '0', 'box-sizing': 'border-box' });
  const color = live.get('background-color');
  if (spread > 0 && color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') {
    // Spread the color outside the paint box without covering its image or doubling its alpha.
    const shadow = live.get('box-shadow');
    const extension = `0 0 0 ${spread}px ${color}`;
    box.style.setProperty('box-shadow', shadow && shadow !== 'none' ? `${shadow}, ${extension}` : extension, 'important');
  }
  restateAs(box, live, host, bareOf(box), baselines);
  clip.append(box);
  return clip;
}

function backdropBounds(el: Element, host: HTMLElement): { bounds: Record<string, string>; spread: number } {
  const style = getComputedStyle(el, '::backdrop');
  const rect = host.getBoundingClientRect();
  const px = (value: string) => parseFloat(value) || 0;
  const borderBox = style.boxSizing === 'border-box';
  const width = px(style.width) + (borderBox ? 0 : px(style.paddingLeft) + px(style.paddingRight) + px(style.borderLeftWidth) + px(style.borderRightWidth));
  const height = px(style.height) + (borderBox ? 0 : px(style.paddingTop) + px(style.paddingBottom) + px(style.borderTopWidth) + px(style.borderBottomWidth));
  const viewport = host.ownerDocument.documentElement;
  const left = style.left === 'auto' ? viewport.clientWidth - px(style.right) - width - px(style.marginRight) : px(style.left) + px(style.marginLeft);
  const top = style.top === 'auto' ? viewport.clientHeight - px(style.bottom) - height - px(style.marginBottom) : px(style.top) + px(style.marginTop);
  const fillsViewport = left === 0 && top === 0 && width >= viewport.clientWidth && height >= viewport.clientHeight;
  const local = localDisplacement(host, left + width / 2 - rect.x - rect.width / 2, top + height / 2 - rect.y - rect.height / 2);
  const across = localDisplacement(host, width, 0);
  const down = localDisplacement(host, 0, height);
  const w = Math.abs(across.x) + Math.abs(down.x);
  const h = Math.abs(across.y) + Math.abs(down.y);
  const x = local.x + (host.offsetWidth - w) / 2 - host.clientLeft;
  const y = local.y + (host.offsetHeight - h) / 2 - host.clientTop;
  return {
    bounds: { inset: `${y}px auto auto ${x}px`, width: `${w}px`, height: `${h}px` },
    spread: fillsViewport ? Math.max(0, x, y, host.clientWidth - x - w, host.clientHeight - y - h) : 0,
  };
}

/** Writes onto `out`, a copy of `el` or a stand-in for it, what `el` computes and a bare element like `out` under `flatParent` would not. */
function restate(el: Element, flatParent: Element, out: Element, capture: Capture): void {
  if (!('style' in out)) return;
  out.setAttribute(FLAT, '');
  // An inline style a rule overrode would win again without it.
  out.removeAttribute('style');
  const { baselines } = capture;
  const live = new Map(withScrollbars(el, baselines.sample(el)));
  if (el instanceof SVGElement) keepCurrentColor(el, live);
  // Asked for in pixels, a height keeps in the bottom margin of the last child, which an auto one lets through.
  if (live.get('display') === 'block' && el.computedStyleMap?.().get('height')?.toString() === 'auto') live.set('height', 'auto');
  restateAs(out as HTMLElement, live, flatParent, bareOf(out.localName === el.localName ? el : out), baselines);
}

/** Puts `currentcolor` back in `live` for each color of `el`, a shape a `<use>` may draw, that is it, though it computes as a color. */
function keepCurrentColor(el: SVGElement, live: Map<string, string>): void {
  if (!el.closest('symbol, defs, svg [id]') || typeof el.animate !== 'function') return;
  const same = [...SHAPE_COLORS].filter((name) => live.get(name) === live.get('color'));
  if (same.length > 0) for (const name of followingColor(el, same)) live.set(name, 'currentcolor');
}

/** Has `settle` write on `out` each of `live`'s values that `like`, a bare element under `flatParent`, would not compute. */
function restateAs(out: HTMLElement, live: StyleSample, flatParent: Element, like: BareElement, baselines: Baselines): void {
  const { style } = out;
  baselines.compare(flatParent, like, (bare) => {
    for (const [name, value] of differing(live, bare, out.localName)) {
      // Written already by what keeps live state, in place of the live value.
      if (!style.getPropertyValue(name)) style.setProperty(name, value, 'important');
    }
  });
}

/** `live` with the size to ask for: a content box computes as what its scrollbars leave, and is asked for with them. */
function withScrollbars(el: Element, live: StyleSample): StyleSample {
  if (!(el instanceof HTMLElement) || live.get('box-sizing') !== 'content-box') return live;
  const { across, down } = scrollbarsOf(el, getComputedStyle(el));
  if (across === 0 && down === 0) return live;
  const wider = (side: string, by: number): [string, string] => [side, `${parseFloat(live.get(side) ?? '') + by}px`];
  return new Map([...live, wider('width', across), wider('height', down)]);
}

/** The mark a rule of the capture's own names `out` by, given on first asking. */
function markOf(out: Element, capture: Capture): string {
  const mark = out.getAttribute(MARK) ?? String(capture.next++);
  out.setAttribute(MARK, mark);
  return mark;
}
