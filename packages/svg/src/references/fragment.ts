/** Looking up the element a same-document reference names (`#id`, `url(#id)`). */
import { imageHref } from '../read/readImage';

/** `id` with its percent escapes decoded, or as written where one is malformed. */
function decoded(id: string): string {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

/** What `find` has for the fragment `id`: as it is written, so an id holding a `%` is found, else percent-decoded. */
export function atFragment<T>(id: string, find: (id: string) => T | null | undefined): T | undefined {
  return find(id) ?? (id.includes('%') ? find(decoded(id)) : undefined) ?? undefined;
}

/** What `find` has for the `href` of `el`; undefined where that names nothing in this document. */
export function atHref<T>(el: Element, find: (id: string) => T | null | undefined): T | undefined {
  const href = imageHref(el)?.trim();
  return href?.startsWith('#') ? atFragment(href.slice(1), find) : undefined;
}

/** The element of `el`'s document that its `href` names. */
export const hrefElement = (el: Element): Element | undefined => atHref(el, (id) => el.ownerDocument.getElementById(id));
