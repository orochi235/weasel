import { type BareElement, type Baselines, bareOf, differing, SHAPE_COLORS, type StyleSample } from './captureBaseline';
import { FLAT } from './captureFlat';
import { followingColor, heldStyle, writeAll } from './captureMeasure';
import { restatePseudos } from './capturePseudos';
import { controlStandIn, fillStandIn, isScrolledControl, scrollbarsOf } from './captureControls';
import { keepLive } from './captureLive';
import { keepScroll, keepStuck, type ScrolledContent } from './captureScroll';
import { inTopLayer, topLayerOrder } from './captureTopLayer';

/** What a copy is made with, and the rules it needs beside its inlined styles: each pseudo-element an element showed. */
interface Capture {
  rules: string[];
  next: number;
  baselines: Baselines;
  /** The document the copies are made in: one with no window, where a custom element's tag runs none of its code. */
  inert: Document;
  /** An element whose copy the caller lays out unscrolled, with all its content showing. */
  unscrolled: Element | null;
  scrolled: ScrolledContent;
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
  const scrolled: ScrolledContent = {
    shownBy: new Map(),
    held: new Set(),
    // One attribute more than a restated pseudo-element's own rule names, to win over it.
    rule: (out, pseudo, body) => void capture.rules.push(`[${MARK}="${markOf(out, capture)}"][${MARK}][${MARK}]${pseudo}{${body}}`),
  };
  const capture: Capture = { rules: [], next: 0, baselines, unscrolled, scrolled, copies: new Map(), topLayer: [], inert: source.ownerDocument.implementation.createHTMLDocument('') };
  const copy = capture.inert.importNode(source, false);
  copyElement(source, copy, source.parentElement ?? source, capture);
  copyTopLayer(source, copy, capture);
  return { copy, copies: capture.copies, rules: capture.rules };
}

function copyElement(el: Element, out: Element, parent: Element, capture: Capture): void {
  const shadow = el.shadowRoot;
  capture.copies.set(el, out);
  restate(el, parent, out, capture);
  if ('style' in out) {
    const rule = (selector: string, body: string) => void capture.rules.push(`${selector}{${body}}`);
    restatePseudos(el, capture.baselines, rule, () => `[${MARK}="${markOf(out, capture)}"]`);
  }
  const assigned = el instanceof HTMLSlotElement ? el.assignedNodes() : [];
  const children = assigned.length ? assigned : Array.from((shadow ?? el).childNodes);
  const pairs: [Node, Node][] = [];
  for (const child of children) {
    if (child.nodeType !== Node.ELEMENT_NODE) {
      const clone = capture.inert.importNode(child, false);
      out.append(clone);
      pairs.push([child, clone]);
      continue;
    }
    const element = child as Element;
    if (UNSHOWN.has(element.localName)) continue;
    if (inTopLayer(element)) {
      capture.topLayer.push(element);
      continue;
    }
    if (isScrolledControl(element)) {
      const box = controlStandIn(element);
      out.append(box);
      pairs.push([element, box]);
      restate(element, el, box, capture);
      fillStandIn(element, box);
      continue;
    }
    const clone = capture.inert.importNode(element, false);
    out.append(clone);
    pairs.push([element, clone]);
    copyElement(element, clone, el, capture);
  }
  capture.scrolled.shownBy.set(el, pairs);
  if (el === capture.unscrolled) keepStuck(el, out, capture.scrolled);
  else keepScroll(el, out, capture.scrolled);
  keepLive(el, out);
}

/**
 * Paints the top layer, which only a live document has, over `out`, the copy of the story `host`: each element where it stands live, above a stand-in for its backdrop.
 */
function copyTopLayer(host: Element, out: Element, capture: Capture): void {
  const copies = new Map<Element, HTMLElement>();
  // One inside another is met, and added, as the outer one is copied.
  for (const el of capture.topLayer) {
    const copy = capture.inert.importNode(el, false) as HTMLElement;
    copies.set(el, copy);
    copyElement(el, copy, host, capture);
  }
  for (const el of topLayerOrder(capture.topLayer)) {
    const copy = copies.get(el)!;
    writeAll(copy, { ...heldStyle(el, host, host), ...ON_TOP });
    const backdrop = backdropOf(el, host, capture);
    out.append(...(backdrop ? [backdrop] : []), copy);
  }
}

/** A box as `el`'s `::backdrop` looks, over the part of the content the host shows, all of which the live one covers. */
function backdropOf(el: Element, host: Element, { baselines, inert }: Capture): Element | undefined {
  const live = baselines.sample(el, '::backdrop');
  if (!live.size || live.get('display') === 'none') return undefined;
  const box = inert.createElement('fg-top-backdrop');
  box.setAttribute(FLAT, '');
  writeAll(box, { position: 'absolute', inset: '0', margin: '0', width: 'auto', height: 'auto', ...ON_TOP });
  restateAs(box, live, host, bareOf(box), baselines);
  return box;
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
