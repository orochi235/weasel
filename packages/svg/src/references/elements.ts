/**
 * Document-wide element index, keyed by `id`.
 *
 * Paint servers (`<linearGradient>`, `<radialGradient>`, `<pattern>`) are
 * referenced by id from anywhere in the document, and SVG places no
 * requirement on where they are *declared* — `<defs>` is a convention, not a
 * rule, and a gradient may also name another gradient it inherits from. Both
 * the gradient and the pattern collectors resolve those references against
 * this index.
 */

import { tagOf } from '../read/svgTag';

/** Element-id → element, for one set of tag names. */
export type ElementTable = Map<string, Element>;

/**
 * Index `root` and every descendant whose lowercased tag name is in `tags`
 * and that carries an `id`. The first element of any tag to declare an id owns
 * it, which is what a browser's `getElementById` does: a gradient whose id an
 * earlier `<rect>` already holds is not indexed, so `url(#id)` finds the rect.
 */
export function collectElementsByTag(
  root: Element, tags: ReadonlySet<string>, nameOf: (el: Element) => string = tagOf,
): ElementTable {
  const out: ElementTable = new Map();
  const seen = new Set<string>();
  const consider = (el: Element): void => {
    const id = el.getAttribute('id');
    if (!id || seen.has(id)) return;
    seen.add(id);
    if (tags.has(nameOf(el))) out.set(id, el);
  };
  consider(root);
  const all = root.getElementsByTagName('*');
  for (let i = 0; i < all.length; i++) consider(all[i]);
  return out;
}
