/**
 * What an SVG animation element says about itself, read alike by the clip it becomes and by the
 * parse that records what it animates: the element it animates.
 */

/** `el`'s `href`, or its `xlink:href`; null with neither. */
export const hrefOf = (el: Element): string | null => el.getAttribute('href') ?? el.getAttributeNS('http://www.w3.org/1999/xlink', 'href');

/** The element animation `el` animates: the one its `href` names in this document, or with no `href` its parent.
 *  Null where its `href` names none here, another document's among them. */
export function smilTargetOf(el: Element): Element | null {
  const href = hrefOf(el);
  if (href === null) return el.parentElement;
  return href.startsWith('#') ? el.ownerDocument.getElementById(href.slice(1)) : null;
}
