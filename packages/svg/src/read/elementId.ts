/** What the import calls an element: the `id` it was written with, or one made up for an element a clip has to name. */

/** The names made up, kept beside the elements so no selector the document's stylesheets are written with sees them. */
const generated = new WeakMap<Element, string>();

/** `el`'s `id`, or the name {@link elementNamer} gave it; empty for neither. */
export const idOf = (el: Element): string => el.id || (generated.get(el) ?? '');

/**
 * Names elements under `root` that have no `id`: `<prefix>-1` and on, past every name in use in the document or
 * under a `root` taken out of one. An element with a name keeps it.
 */
export function elementNamer(root: Element, prefix: string): (el: Element) => string {
  let taken: Set<string> | undefined;
  let made = 0;
  return (el) => {
    const known = idOf(el);
    if (known) return known;
    taken ??= new Set([root, ...root.getElementsByTagName('*'), ...root.ownerDocument.getElementsByTagName('*')].map(idOf));
    let name: string;
    do name = `${prefix}-${++made}`; while (taken.has(name));
    taken.add(name);
    generated.set(el, name);
    return name;
  };
}
