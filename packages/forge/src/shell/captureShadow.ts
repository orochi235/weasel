import { type Baselines, createBaselines, differing, FLAT, MOTION } from './captureBaseline';
import { keepLive, keepScroll } from './captureLive';

/** Rules the picture needs beside the inlined styles: each `::before` and `::after` a flattened element showed. */
interface ShadowCapture {
  rules: string[];
  next: number;
  baselines: Baselines;
  /** An element whose scroll offset the caller accounts for itself, so its copy is left unscrolled. */
  unscrolled: Element | null;
}

/** Elements whose style comes from the document and whose content the picture never shows. */
const UNSHOWN = new Set(['style', 'link', 'script', 'template']);
const PSEUDOS = ['::before', '::after', '::marker'] as const;
const MARK = 'data-fg-shadow';
/** What a pseudo-element computes with nothing set: an inline box, as a `<span>` has. */
const PSEUDO_BASE = { localName: 'span', namespaceURI: 'http://www.w3.org/1999/xhtml' };

/**
 * Copies the composed story, restating styles where a shadow boundary is removed, and showing each scrolled element's
 * content where its scroll offset left it, but `unscrolled`'s.
 */
export function copyCapture(source: HTMLElement, unscrolled: Element | null = null): { copy: HTMLElement; shadowRules: string[] } {
  const capture: ShadowCapture = { rules: [], next: 0, baselines: createBaselines(source.ownerDocument), unscrolled };
  const copy = source.cloneNode(false) as HTMLElement;
  try {
    copyElement(source, copy, source.parentElement ?? source, false, capture);
    return { copy, shadowRules: capture.rules };
  } finally {
    capture.baselines.dispose();
  }
}

function copyElement(el: Element, out: Element, parent: Element, inShadow: boolean, capture: ShadowCapture): void {
  const shadow = el.shadowRoot;
  if (inShadow || shadow) restate(el, parent, out, capture);
  const assigned = inShadow && el instanceof HTMLSlotElement ? el.assignedNodes() : [];
  const children = assigned.length ? assigned : Array.from((shadow ?? el).childNodes);
  const pairs: [Node, Node][] = [];
  for (const child of children) {
    if (child.nodeType !== Node.ELEMENT_NODE) {
      const clone = child.cloneNode(false);
      out.append(clone);
      pairs.push([child, clone]);
      continue;
    }
    const element = child as Element;
    const flattened = inShadow || shadow !== null;
    if (flattened && UNSHOWN.has(element.localName)) continue;
    const clone = element.cloneNode(element.localName === 'template') as Element;
    out.append(clone);
    pairs.push([element, clone]);
    copyElement(element, clone, el, flattened, capture);
  }
  if (el !== capture.unscrolled) keepScroll(el, pairs);
  keepLive(el, out);
}

/**
 * Writes onto `out` what `el` computes and a bare element of its tag under `flatParent` would not, and a rule for each
 * pseudo-element of `el` that shows content.
 */
function restate(el: Element, flatParent: Element, out: Element, capture: ShadowCapture): void {
  if (!('style' in out)) return;
  out.setAttribute(FLAT, '');
  const style = (out as HTMLElement).style;
  for (const name of Array.from(style)) {
    if (MOTION.test(name)) style.removeProperty(name);
  }
  for (const [name, value] of differing(getComputedStyle(el), getComputedStyle(capture.baselines.of(flatParent, el)))) {
    style.setProperty(name, value, 'important');
  }
  for (const pseudo of PSEUDOS) {
    const shown = getComputedStyle(el, pseudo);
    if (pseudo === '::marker') {
      if (!getComputedStyle(el).display.split(' ').includes('list-item')) continue;
    } else if (!shown.content || shown.content === 'none' || shown.content === 'normal') continue;
    if (!out.hasAttribute(MARK)) out.setAttribute(MARK, String(capture.next++));
    const base = getComputedStyle(capture.baselines.of(el, PSEUDO_BASE));
    const body = differing(shown, base).map(([name, value]) => `${name}:${value} !important;`).join('');
    capture.rules.push(`[${FLAT}][${MARK}="${out.getAttribute(MARK)}"]${pseudo}{${body}}`);
  }
}
