/**
 * The stylesheet a document or a shadow root holds its themes' rules in, and
 * the count of what still uses each one.
 *
 * A rule lives where its elements do: a popout window's document and a shadow
 * root each get a sheet of their own, since a rule in the opener's document
 * styles nothing in either. A rule nobody holds any more leaves its sheet, so
 * a page that mints a theme per instance holds only the live ones.
 */

/** Where an element's styles come from. */
export type StyleRoot = Document | ShadowRoot;

const STYLE_ID = 'wzl-themes';

interface Variant {
  /** 0 is the definition whose elements carry no `data-wzl-variant`; a second,
   *  different definition held at once under the same name and selection gets its own. */
  id: number;
  body: string;
  holds: number;
}

interface RootSheet {
  /** `selector` → the definitions held under it. */
  rules: Map<string, Variant[]>;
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
    .flatMap(([selector, variants]) =>
      [...variants].sort((a, b) => a.id - b.id).map((v) => `${selector}${only(v.id)} { ${v.body} }`))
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
    held.styleEl = documentOf(root).createElement('style');
    held.styleEl.id = STYLE_ID;
    ('host' in root ? root : root.head).appendChild(held.styleEl);
  }
  held.styleEl.textContent = css;
}

/**
 * Hold the rule `selector { body }` in `root`'s sheet. Returns the variant id
 * the holder's element is to carry (0 for none) and the release, which takes
 * the rule out of the sheet once nothing else holds it.
 */
export function holdRule(root: StyleRoot, selector: string, body: string): { variant: number; release: () => void } {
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
  const variants = held.rules.get(selector) ?? [];
  let variant = variants.find((v) => v.body === body);
  if (variant) {
    variant.holds++;
  } else {
    let id = 0;
    while (variants.some((v) => v.id === id)) id++;
    variant = { id, body, holds: 1 };
    held.rules.set(selector, [...variants, variant]);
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
      const left = (sheet.rules.get(selector) ?? []).filter((v) => v !== mine);
      if (left.length > 0) sheet.rules.set(selector, left);
      else sheet.rules.delete(selector);
      write(root, sheet);
    },
  };
}
