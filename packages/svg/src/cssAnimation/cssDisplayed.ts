/** Which elements CSS runs no animation on: those `display: none` leaves without a box. */
import { undisplayed } from '../read/hiddenElement';
import { taggedIn } from '../read/svgTag';
import { hrefElement } from '../references/fragment';

/**
 * Those of `elements`, `root` and everything under it in document order, that are `display: none` or inside one that
 * is. `shows` says whether the clip animates an element's `display`, which keeps it and what it holds; and a `<use>`
 * draws a copy of what it names wherever that sits.
 */
export function undisplayedAmong(root: Element, elements: readonly Element[], shows: (el: Element) => boolean): ReadonlySet<Element> {
  const out = new Set<Element>();
  let used: ReadonlySet<Element | undefined> | undefined;
  for (const el of elements) {
    const inside = el !== root && out.has(el.parentElement!) && !(used ??= new Set(taggedIn(root, 'use').map(hrefElement))).has(el);
    if (inside || (undisplayed(el) && !shows(el))) out.add(el);
  }
  return out;
}
