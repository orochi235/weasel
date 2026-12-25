/** How the package names an element it dispatches on. */

export const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * The namespace weasel's own paint servers are written in, and the prefix they
 * are written under. A conic gradient has no SVG element to target — SVG has
 * `linearGradient` and `radialGradient` and nothing else — so it goes out as a
 * foreign-namespaced def that this package reads back and every other renderer
 * skips in favor of the paint fallback color beside the reference.
 *
 * A registered paint kind's own `toSvg` may use this prefix too: the root
 * declares it whenever any paint in the document lacks a native SVG form.
 */
/**
 * Element tags we accept and lower; anything else triggers a warning. Held here, a module with no
 * imports, so `conditional` can read it at load inside the lowerLeaf ↔ cssGeometry import cycle.
 */
export const SUPPORTED_LEAF_TAGS: ReadonlySet<string> = new Set([
  'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path',
]);

export const WEASEL_NS = 'urn:weasel-js:svg';
export const WEASEL_NS_PREFIX = 'wzl';

/**
 * The name `el` is dispatched by: its local name, lowercased, when it is in the SVG namespace or in
 * none (a document without `xmlns`), so `<s:rect>` bound to SVG is a `rect`. Outside the SVG
 * namespace, its lowercased prefix and local name (`:rect` with no prefix), which no SVG tag matches;
 * one in weasel's own namespace takes {@link WEASEL_NS_PREFIX} whatever prefix it was written with
 * (`wzl:conicgradient`), and one in any other namespace written under that prefix is named as if it
 * had none (`:conicgradient`), so only weasel's namespace ever yields a `wzl:` name.
 */
export function tagOf(el: Element): string {
  const ns = el.namespaceURI;
  if (ns == null || ns === SVG_NS) return el.localName.toLowerCase();
  if (ns === WEASEL_NS) return `${WEASEL_NS_PREFIX}:${el.localName}`.toLowerCase();
  const prefix = (el.prefix ?? '').toLowerCase();
  return `${prefix === WEASEL_NS_PREFIX ? '' : prefix}:${el.localName.toLowerCase()}`;
}

/** Attribute `name` of `el` in weasel's namespace, under whatever prefix, or as `wzl:` in a document that binds none. */
export function weaselAttr(el: Element, name: string): string | null {
  return el.getAttributeNS(WEASEL_NS, name) ?? el.getAttribute(`${WEASEL_NS_PREFIX}:${name}`);
}

/** Every element below `root` whose {@link tagOf} is `tag`, in document order. */
export function taggedIn(root: Element | Document, tag: string): Element[] {
  return Array.from(root.getElementsByTagName('*')).filter((el) => tagOf(el) === tag);
}
