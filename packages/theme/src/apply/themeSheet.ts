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

/** How a root is given its css: an adopted constructed sheet, or a `<style>` element. A root holds one at a time. */
interface Delivery {
  readonly adopted: boolean;
  write(css: string): void;
  /** Takes it out of the root. */
  remove(): void;
  /** Whether the root still holds it: one adopted into another document drops its adopted sheets. */
  inPlace(): boolean;
}

interface RootSheet {
  /** `selector` → the definitions held under it. */
  rules: Map<string, Rule>;
  delivery: Delivery | null;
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
    held.delivery?.remove();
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

/** Whether `root` takes an adopted sheet: its document has a window, and the root has adopted sheets. */
function adopts(root: StyleRoot): boolean {
  const Sheet = documentOf(root).defaultView?.CSSStyleSheet;
  return !!Sheet && 'replaceSync' in Sheet.prototype && Array.isArray(root.adoptedStyleSheets);
}

/**
 * A new delivery of `css` into `root`, of the kind it takes now. Not `@weasel-js/react`'s `adoptCss`, which this
 * models: this entry loads without React.
 */
function deliver(root: StyleRoot, css: string): Delivery {
  const doc = documentOf(root);
  if (adopts(root)) {
    // From the root's own window: a sheet made in another document cannot be adopted here.
    const sheet = new doc.defaultView!.CSSStyleSheet();
    sheet.replaceSync(css);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    return {
      adopted: true,
      write: (next) => sheet.replaceSync(next),
      remove: () => {
        if (Array.isArray(root.adoptedStyleSheets)) root.adoptedStyleSheets = root.adoptedStyleSheets.filter((s) => s !== sheet);
      },
      inPlace: () => root.adoptedStyleSheets.includes(sheet),
    };
  }
  // As `adoptCss` does: an HTML `<style>` in any document, under the root element where there is no `<head>`.
  const styleEl = doc.createElementNS('http://www.w3.org/1999/xhtml', 'style') as HTMLStyleElement;
  styleEl.id = STYLE_ID;
  styleEl.textContent = css;
  ('host' in root ? root : (root.head ?? root.documentElement)).appendChild(styleEl);
  return {
    adopted: false,
    write: (next) => {
      styleEl.textContent = next;
    },
    remove: () => styleEl.remove(),
    inPlace: () => styleEl.getRootNode() === root,
  };
}

/** Whether `root` still holds the delivery written to it, of the kind it takes now. */
const inPlace = (root: StyleRoot, held: RootSheet): boolean =>
  !!held.delivery && held.delivery.adopted === adopts(root) && held.delivery.inPlace();

function write(root: StyleRoot, held: RootSheet): void {
  const css = [...held.rules]
    .flatMap(([selector, { variants }]) =>
      [...variants].sort((a, b) => a.id - b.id).flatMap((v) => [
        `${selector}${only(v.id)} { ${v.body} }`,
        ...themedScrollbarRules(`${selector}${only(v.id)}`, v.scrollbars),
      ]))
    .join('\n');
  if (inPlace(root, held)) {
    held.delivery!.write(css);
    return;
  }
  // A root moved to another document may take the other kind now, or have dropped what it held: the old delivery
  // goes before the new one comes, so no rule of it outlives the next write.
  held.delivery?.remove();
  held.delivery = deliver(root, css);
}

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
    sheets.set(root, (held = { rules: new Map(), delivery: null }));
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
      // A sheet the reset forgot is no longer the root's: writing it would put back what the reset took out.
      if (sheets.get(root) !== sheet) return;
      if (--mine.holds > 0) return;
      const rule = sheet.rules.get(selector);
      if (rule) rule.variants = rule.variants.filter((v) => v !== mine);
      if (rule && rule.variants.length === 0) sheet.rules.delete(selector);
      write(root, sheet);
    },
  };
}
