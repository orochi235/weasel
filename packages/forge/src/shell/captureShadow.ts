import { type BareElement, type Baselines, bareOf, differing, type StyleSample } from './captureBaseline';
import { FLAT } from './captureFlat';
import { animatedIn, holdFrame } from './captureMotion';
import { heldStyle, writeAll } from './captureMeasure';
import { restatePseudos } from './capturePseudos';
import { controlStandIn, fillStandIn, isScrolledControl, scrollbarsOf } from './captureControls';
import { keepLive } from './captureLive';
import { keepScroll, type ScrolledContent } from './captureScroll';
import { topLayerMark, topLayerOrder } from './captureTopLayer';

/** Rules the picture needs beside the inlined styles: each pseudo-element a flattened element showed. */
interface ShadowCapture {
  rules: string[];
  next: number;
  baselines: Baselines;
  /** The document the copies are made in: one with no window, where a custom element's tag runs none of its code. */
  inert: Document;
  /** An element whose scroll offset the caller accounts for itself, so its copy is left unscrolled. */
  unscrolled: Element | null;
  scrolled: ScrolledContent;
  animated: ReturnType<typeof animatedIn>;
  /** Each modal and open popover met, which the picture paints over the rest rather than in its place. */
  topLayer: Element[];
}

/** Elements whose style comes from the document and whose content the picture never shows. */
const UNSHOWN = new Set(['style', 'link', 'script', 'template']);
/** Elements whose rules `liveSheetCss` already gives the picture. Their copies stay, emptied, for sibling selectors to count. */
const isSheet = (el: Element) => el.localName === 'style' || (el.localName === 'link' && el.matches('[rel~="stylesheet" i]'));
const MARK = 'data-fg-shadow';
/** Over anything a story can stack; those that share it paint in tree order. */
const ON_TOP = { 'z-index': '2147483647' };
/**
 * Copies the composed story, restating styles where a shadow boundary is removed, and showing each scrolled element's
 * content where its scroll offset left it, but `unscrolled`'s. The restated styles and `shadowRules` are written as
 * `baselines` settles.
 */
export function copyCapture(source: HTMLElement, baselines: Baselines, unscrolled: Element | null = null): { copy: HTMLElement; shadowRules: readonly string[] } {
  const scrolled: ScrolledContent = {
    shownBy: new Map(),
    held: new Set(),
    // One attribute more than a restated pseudo-element's own rule names, to win over it.
    rule: (out, pseudo, body) => void capture.rules.push(`[${MARK}="${markOf(out, capture)}"][${MARK}][${MARK}]${pseudo}{${body}}`),
  };
  const capture: ShadowCapture = { rules: [], next: 0, baselines, unscrolled, scrolled, animated: animatedIn(source), topLayer: [], inert: source.ownerDocument.implementation.createHTMLDocument('') };
  const copy = capture.inert.importNode(source, false);
  copyElement(source, copy, source.parentElement ?? source, false, capture);
  copyTopLayer(source, copy, capture);
  return { copy, shadowRules: capture.rules };
}

function copyElement(el: Element, out: Element, parent: Element, inShadow: boolean, capture: ShadowCapture): void {
  const shadow = el.shadowRoot;
  if (inShadow || shadow) {
    restate(el, parent, out, capture);
    if ('style' in out) {
      const rule = (selector: string, body: string) => void capture.rules.push(`${selector}{${body}}`);
      restatePseudos(el, capture.baselines, rule, () => `[${MARK}="${markOf(out, capture)}"]`);
    }
  } else {
    holdFrame(el, out, capture.animated.get(el), (pseudo, body) => void capture.rules.push(`[${MARK}="${markOf(out, capture)}"]${pseudo}{${body}}`));
  }
  const assigned = inShadow && el instanceof HTMLSlotElement ? el.assignedNodes() : [];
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
    const flattened = inShadow || shadow !== null;
    if (flattened && UNSHOWN.has(element.localName)) continue;
    const mark = topLayerMark(element);
    if (mark) {
      out.append(topLayerPlace(element, mark, capture));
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
    const clone = capture.inert.importNode(element, element.localName === 'template');
    out.append(clone);
    if (isSheet(element)) {
      clone.removeAttribute('href');
      continue;
    }
    pairs.push([element, clone]);
    copyElement(element, clone, el, flattened, capture);
  }
  capture.scrolled.shownBy.set(el, pairs);
  if (el !== capture.unscrolled) keepScroll(el, out, capture.scrolled);
  keepLive(el, out);
}

/**
 * What stands where `el` is in the tree while its copy is painted over the story: the element alone, hidden, for the
 * selectors that count it or ask about it.
 */
function topLayerPlace(el: Element, mark: string, capture: ShadowCapture): Element {
  capture.topLayer.push(el);
  const place = capture.inert.importNode(el, false);
  place.setAttribute(mark, '');
  (place as HTMLElement).style.setProperty('display', 'none', 'important');
  return place;
}

/**
 * Paints the top layer, which only a live document has, over `out`, the copy of the story `host`: each element flattened,
 * since it leaves the place its rules reach it at, where it stands live, above a stand-in for its backdrop.
 */
function copyTopLayer(host: Element, out: Element, capture: ShadowCapture): void {
  const copies = new Map<Element, HTMLElement>();
  // One inside another is met, and added, as the outer one is copied.
  for (const el of capture.topLayer) {
    const copy = capture.inert.importNode(el, false) as HTMLElement;
    copies.set(el, copy);
    copyElement(el, copy, host, true, capture);
  }
  for (const el of topLayerOrder(capture.topLayer)) {
    const copy = copies.get(el)!;
    writeAll(copy, { ...heldStyle(el, host, host), ...ON_TOP });
    const backdrop = backdropOf(el, host, capture);
    out.append(...(backdrop ? [backdrop] : []), copy);
  }
}

/** A box as `el`'s `::backdrop` looks, over the part of the content the host shows, all of which the live one covers. */
function backdropOf(el: Element, host: Element, { baselines, inert }: ShadowCapture): Element | undefined {
  const live = baselines.sample(el, '::backdrop');
  if (!live.size || live.get('display') === 'none') return undefined;
  const box = inert.createElement('fg-top-backdrop');
  box.setAttribute(FLAT, '');
  writeAll(box, { position: 'absolute', inset: '0', margin: '0', width: 'auto', height: 'auto', ...ON_TOP });
  restateAs(box, live, host, bareOf(box), baselines);
  return box;
}

/** Writes onto `out`, a copy of `el` or a stand-in for it, what `el` computes and a bare element like `out` under `flatParent` would not. */
function restate(el: Element, flatParent: Element, out: Element, capture: ShadowCapture): void {
  if (!('style' in out)) return;
  out.setAttribute(FLAT, '');
  // An inline style a rule of the shadow root's overrode would win again without it.
  out.removeAttribute('style');
  const { baselines } = capture;
  const live = withScrollbars(el, baselines.sample(el));
  restateAs(out as HTMLElement, live, flatParent, bareOf(out.localName === el.localName ? el : out), baselines);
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
function markOf(out: Element, capture: ShadowCapture): string {
  const mark = out.getAttribute(MARK) ?? String(capture.next++);
  out.setAttribute(MARK, mark);
  return mark;
}
