import { trackElement } from './elementRoots';

/** Where an element's styles come from. */
export type StyleRoot = Document | ShadowRoot;

/**
 * The root `el`'s styles come from: its shadow root, else its document. Read from the node itself rather than
 * by `instanceof`: a shadow root adopted into another window keeps the prototype of the realm that made it.
 */
export function styleRootOf(el: Element): StyleRoot {
  const root = el.getRootNode();
  return root.nodeType === 11 && 'host' in root ? (root as ShadowRoot) : el.ownerDocument;
}

/** A sheet {@link adoptCss} put in a root. */
export interface AdoptedCss {
  /** Replace the sheet's text. */
  write: (css: string) => void;
  /** Take the sheet out of its root. */
  release: () => void;
}

/** An {@link AdoptedCss} that says whether its root still holds it: one adopted into another document drops its
 *  adopted sheets. */
interface PlacedCss extends AdoptedCss {
  inPlace: () => boolean;
}

const XHTML = 'http://www.w3.org/1999/xhtml';

const documentOf = (root: StyleRoot): Document => ('host' in root ? root.ownerDocument : root);

/** Whether `root` can hold `css` as a constructed sheet. One drops `@import`, which a `<style>` loads; the word in a
 *  comment or a string only picks the `<style>`, which holds any css. */
function takesConstructed(root: StyleRoot, css: string): boolean {
  const Sheet = documentOf(root).defaultView?.CSSStyleSheet;
  return Sheet !== undefined && 'replaceSync' in Sheet.prototype && Array.isArray(root.adoptedStyleSheets)
    && !/@import/i.test(css);
}

function placeConstructed(root: StyleRoot, css: string): PlacedCss {
  // From the root's own window: a constructed sheet cannot be adopted across documents.
  const sheet = new (documentOf(root).defaultView as Window & typeof globalThis).CSSStyleSheet();
  sheet.replaceSync(css);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  return {
    write: (next) => sheet.replaceSync(next),
    release: () => {
      root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== sheet);
    },
    inPlace: () => root.adoptedStyleSheets.includes(sheet),
  };
}

function placeStyle(root: StyleRoot, css: string, styleId?: string): PlacedCss {
  const doc = documentOf(root);
  // An HTML `<style>` whatever the document: `createElement` in a parsed SVG or XML document makes no such element.
  const style = doc.createElementNS(XHTML, 'style');
  if (styleId !== undefined) style.id = styleId;
  style.textContent = css;
  // A document with no `<head>` (one still being built, or an SVG document) holds it under its root element.
  ('host' in root ? root : (doc.head ?? doc.documentElement)).appendChild(style);
  return {
    write: (next) => {
      style.textContent = next;
    },
    release: () => style.remove(),
    inPlace: () => style.getRootNode() === root,
  };
}

function placeCss(root: StyleRoot, css: string, styleId?: string): PlacedCss {
  const place = (text: string, asSheet: boolean): PlacedCss =>
    asSheet ? placeConstructed(root, text) : placeStyle(root, text, styleId);
  let constructed = takesConstructed(root, css);
  let placed = place(css, constructed);
  let released = false;
  return {
    write: (next) => {
      if (released) return;
      const nextConstructed = takesConstructed(root, next);
      const inPlace = placed.inPlace();
      if (nextConstructed === constructed && inPlace) {
        placed.write(next);
        return;
      }
      const old = placed;
      placed = place(next, nextConstructed);
      constructed = nextConstructed;
      if (inPlace) old.release();
    },
    release: () => {
      released = true;
      placed.release();
    },
    inPlace: () => placed.inPlace(),
  };
}

/**
 * A sheet of its own in `root`, holding `css`: an adopted constructed sheet
 * where the root takes one and `css` has no `@import`, else a `<style>`, with
 * `styleId` as its id when one is passed. A `write` that adds or drops an
 * `@import` changes which of the two holds it.
 */
export function adoptCss(root: StyleRoot, css: string, styleId?: string): AdoptedCss {
  return placeCss(root, css, styleId);
}

let held = new WeakMap<StyleRoot, Map<string, PlacedCss>>();

/**
 * Hold `css` in the root `el`'s styles come from, once per root however many
 * elements ask, and never take it back out: for a component's fixed rules. A
 * root that lost it by moving to another document is given it again.
 */
export function adoptCssOnce(el: Element, css: string): void {
  const root = styleRootOf(el);
  let rules = held.get(root);
  if (rules === undefined) held.set(root, (rules = new Map()));
  if (rules.get(css)?.inPlace()) return;
  // Recorded only once placed, so a root that could not take it yet is tried again.
  rules.set(css, placeCss(root, css));
}

/** Install fixed rules on attach and follow the element's style root until released. */
export function followElementCss(el: Element, ...rules: readonly string[]): () => void {
  const tracker = trackElement(() => el, () => {
    for (const rule of rules) adoptCssOnce(el, rule);
  });
  tracker.sync();
  return tracker.stop;
}

/** Test seam: forgets which roots hold which rules. */
export function __resetAdoptedCss(): void {
  held = new WeakMap();
}
