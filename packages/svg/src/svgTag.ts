/** How the package names an element it dispatches on. */

export const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * The name `el` is dispatched by: its local name, lowercased, when it is in the SVG namespace or in
 * none (a document without `xmlns`), so `<s:rect>` bound to SVG is a `rect`. Outside the SVG
 * namespace, its lowercased prefix and local name (`weasel:conicgradient`, or `:rect` with no
 * prefix), which no SVG tag matches.
 */
export function tagOf(el: Element): string {
  const ns = el.namespaceURI;
  return (ns == null || ns === SVG_NS ? el.localName : `${el.prefix ?? ''}:${el.localName}`).toLowerCase();
}

/** Every element below `root` whose {@link tagOf} is `tag`, in document order. */
export function taggedIn(root: Element | Document, tag: string): Element[] {
  return Array.from(root.getElementsByTagName('*')).filter((el) => tagOf(el) === tag);
}
