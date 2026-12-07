// `checkVisibilityCSS` is the option's first name, which browsers before `visibilityProperty` read instead.
const NATIVE: CheckVisibilityOptions = { visibilityProperty: true, checkVisibilityCSS: true };

/** Whether `el` is drawn: no `display: none` on it or above it, and not `visibility` hidden or collapsed. An image
 *  map's `<area>` has no box of its own and is drawn as the image using its map is.
 *  Under an undrawn `within`, only `el` and its ancestors below `within` are read, so showing `within` later finds
 *  `el` as it will be drawn then; where `checkVisibility` is missing (jsdom), only they are read anyway. */
export const isRendered = (el: HTMLElement, within?: Element | null): boolean => {
  if (el.localName === 'area') {
    const image = imageOfArea(el);
    return image !== null && isRendered(image, within);
  }
  if (typeof el.checkVisibility === 'function') {
    if (el.checkVisibility(NATIVE)) return true;
    if (!within || within.checkVisibility(NATIVE)) return false;
  }
  return drawnBelow(el, within);
};

/** Whether `el` is drawn, reading its style and its ancestors' only up to `within`. */
function drawnBelow(el: HTMLElement, within: Element | null | undefined): boolean {
  const view = el.ownerDocument.defaultView;
  if (!el.isConnected) return false;
  if (!view) return true;
  const own = view.getComputedStyle(el);
  if (own.visibility !== 'visible' || own.display === 'none') return false;
  for (let at = drawnParentOf(el); at && at !== within; at = drawnParentOf(at)) {
    const style = view.getComputedStyle(at);
    // `content-visibility: hidden` lays the ancestor out but skips drawing what it holds.
    if (style.display === 'none' || style.getPropertyValue('content-visibility') === 'hidden') return false;
  }
  return true;
}

/** The element `el` is drawn inside: the slot it is assigned to, else its parent, and a shadow root's host above
 *  the root's own children. */
function drawnParentOf(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  const parent = el.parentNode;
  if (parent?.nodeType === Node.DOCUMENT_FRAGMENT_NODE) return (parent as ShadowRoot).host ?? null;
  return el.parentElement;
}

/** The image whose `usemap` names the `<map>` holding `area`, or null where none does. */
function imageOfArea(area: HTMLElement): HTMLElement | null {
  const map = area.closest('map');
  const name = map?.getAttribute('name') || map?.id;
  if (!name) return null;
  const ref = `#${name}`.toLowerCase();
  for (const img of (area.getRootNode() as ParentNode).querySelectorAll<HTMLElement>('img[usemap]')) {
    if (img.getAttribute('usemap')!.toLowerCase() === ref) return img;
  }
  return null;
}
