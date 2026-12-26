/**
 * The stylesheet a document or a shadow root holds its themes' rules in, and
 * the count of what still uses each one.
 *
 * A rule lives where its elements do: a popout window's document and a shadow
 * root each get a sheet of their own, since a rule in the opener's document
 * styles nothing in either. A rule nobody holds any more leaves its sheet, so
 * a page that mints a theme per instance holds only the live ones.
 */

import { wzlAttr, wzlAttrName, wzlValue } from '../model/axes';
import { themedScrollbarRules, type ScrollbarToken } from './scrollbars';

/** Where an element's styles come from. */
export type StyleRoot = Document | ShadowRoot;

const STYLE_ID = 'wzl-themes';

interface Variant {
  /** 0 is the definition whose elements carry no `data-wzl-variant`; a second,
   *  different definition held at once under the same name and selection gets its own. */
  id: number;
  body: string;
  /** The scrollbar tokens the body declares, so the sheet writes the rules putting each to work. */
  scrollbars: readonly ScrollbarToken[];
  holds: number;
}

/** The definitions held under one selector, and the attribute pairs it matches, each as `attr\0value` with `attr` as {@link wzlAttrName} gives it. */
interface Rule {
  readonly pairs: ReadonlySet<string>;
  variants: Variant[];
}

interface RootSheet {
  /** `selector` → the definitions held under it. */
  rules: Map<string, Rule>;
  sheet: CSSStyleSheet | null;
  styleEl: HTMLStyleElement | null;
}

let sheets = new WeakMap<StyleRoot, RootSheet>();
/** Every root given a sheet, weakly, so the reset can take the sheets back out. */
let rootsHeld = new Set<WeakRef<StyleRoot>>();
let sweepAt = 64;

/** Test seam: takes every sheet out of its root and forgets it, so each case starts clean. */
export function __resetThemeSheet(): void {
  for (const ref of rootsHeld) {
    const root = ref.deref();
    const held = root && sheets.get(root);
    if (!root || !held) continue;
    if (held.sheet) root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== held.sheet);
    held.styleEl?.remove();
  }
  sheets = new WeakMap();
  rootsHeld = new Set();
}

const DOCUMENT_FRAGMENT_NODE = 11;

/**
 * The root `el`'s styles come from: its shadow root, else its document. Read from the node itself rather than
 * by `instanceof`: a shadow root adopted into another window keeps the prototype of the realm that made it.
 */
export function styleRootOf(el: Element): StyleRoot {
  const root = el.getRootNode();
  return root.nodeType === DOCUMENT_FRAGMENT_NODE && 'host' in root ? (root as ShadowRoot) : el.ownerDocument;
}

const documentOf = (root: StyleRoot): Document => ('host' in root ? root.ownerDocument : root);

/** The selector suffix that keeps each definition's rule off the others' elements, at no cost in specificity. */
const only = (id: number): string => (id === 0 ? ':where(:not([data-wzl-variant]))' : `:where([data-wzl-variant='${id}'])`);

function write(root: StyleRoot, held: RootSheet): void {
  const css = [...held.rules]
    .flatMap(([selector, { variants }]) =>
      [...variants].sort((a, b) => a.id - b.id).flatMap((v) => [
        `${selector}${only(v.id)} { ${v.body} }`,
        ...themedScrollbarRules(`${selector}${only(v.id)}`, v.scrollbars),
      ]))
    .join('\n');
  // Not `@weasel-js/react`'s `adoptCss`: this entry loads without React.
  const win = documentOf(root).defaultView;
  const Sheet = win?.CSSStyleSheet;
  if (Sheet && 'replaceSync' in Sheet.prototype && Array.isArray(root.adoptedStyleSheets)) {
    // A root adopted into another document drops its adopted sheets, and a sheet made in the old one cannot
    // be adopted here: build one from the root's own window whenever the held one is no longer in use.
    if (!held.sheet || !root.adoptedStyleSheets.includes(held.sheet)) {
      held.sheet = new Sheet();
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, held.sheet];
    }
    held.sheet.replaceSync(css);
    return;
  }
  if (!held.styleEl || held.styleEl.getRootNode() !== root) {
    held.styleEl?.remove();
    // As `adoptCss` does: an HTML `<style>` in any document, under the root element where there is no `<head>`.
    const styleEl = documentOf(root).createElementNS('http://www.w3.org/1999/xhtml', 'style') as HTMLStyleElement;
    styleEl.id = STYLE_ID;
    ('host' in root ? root : (root.head ?? root.documentElement)).appendChild(styleEl);
    held.styleEl = styleEl;
  }
  held.styleEl.textContent = css;
}

/** Whether `root` still holds the sheet written to it: one adopted into another document drops its adopted sheets. */
const inPlace = (root: StyleRoot, held: RootSheet): boolean =>
  (held.sheet ? root.adoptedStyleSheets.includes(held.sheet) : held.styleEl?.getRootNode() === root);

/** The `data-wzl-<attr>` pairs a theme's rule matches: its name first, then each axis it picks. */
export type ThemePairs = readonly (readonly [attr: string, value: string])[];

/** Whether every pair of one set is in the other: an element matching the larger then matches both rules. */
function overlaps(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  for (const p of small) if (!large.has(p)) return false;
  return true;
}

/**
 * Hold the rule matching `pairs` with `body` in `root`'s sheet, with the rules putting to work each scrollbar token
 * `scrollbars` says the body declares. Returns the variant id the holder's element is
 * to carry (0 for none) and the release, which takes the rule out of the sheet once nothing else holds it.
 *
 * A new body takes the lowest id no other body uses under a selector that overlaps its own, one whose pairs
 * are a subset or a superset of these: an element stamping `[theme][mode][density]` matches a
 * `[theme][mode]` rule too, so the two must not share an id. An id stays fixed for the life of its rule.
 */
export function holdRule(root: StyleRoot, pairs: ThemePairs, body: string, scrollbars: readonly ScrollbarToken[] = []): { variant: number; release: () => void } {
  const selector = pairs.map(([a, v]) => wzlAttr(a, v)).join('');
  let held = sheets.get(root);
  if (!held) {
    sheets.set(root, (held = { rules: new Map(), sheet: null, styleEl: null }));
    // Swept of collected roots as it doubles, so a page minting shadow roots keeps it at the live ones.
    if (rootsHeld.size >= sweepAt) {
      for (const ref of rootsHeld) if (!ref.deref()) rootsHeld.delete(ref);
      sweepAt = Math.max(64, rootsHeld.size * 2);
    }
    rootsHeld.add(new WeakRef(root));
  }
  // Keyed by the attribute name an HTML element keeps, so rules of two themes whose axes differ only by case overlap.
  const keys = new Set(pairs.map(([a, v]) => `${wzlAttrName(a)}\0${wzlValue(v)}`));
  const rule = held.rules.get(selector) ?? { pairs: keys, variants: [] };
  let variant = rule.variants.find((v) => v.body === body);
  if (variant) {
    variant.holds++;
    if (!inPlace(root, held)) write(root, held);
  } else {
    const taken = new Set<number>();
    for (const other of held.rules.values()) {
      if (overlaps(keys, other.pairs)) for (const v of other.variants) if (v.body !== body) taken.add(v.id);
    }
    let id = 0;
    while (taken.has(id)) id++;
    variant = { id, body, scrollbars, holds: 1 };
    rule.variants = [...rule.variants, variant];
    held.rules.set(selector, rule);
    write(root, held);
  }
  const mine = variant;
  const sheet = held;
  let released = false;
  return {
    variant: mine.id,
    release: () => {
      if (released) return;
      released = true;
      if (--mine.holds > 0) return;
      const rule = sheet.rules.get(selector);
      if (rule) rule.variants = rule.variants.filter((v) => v !== mine);
      if (rule && rule.variants.length === 0) sheet.rules.delete(selector);
      write(root, sheet);
    },
  };
}
