// `checkVisibilityCSS` is the option's first name, which browsers before `visibilityProperty` read instead.
const NATIVE: CheckVisibilityOptions = { visibilityProperty: true, checkVisibilityCSS: true };

/** Whether `el` is drawn: no `display: none` on it or above it, and not `visibility` hidden or collapsed. An image
 *  map's `<area>` has no box of its own and is drawn as the image using its map is.
 *  Where `checkVisibility` is missing (jsdom), `display` is read only on `el` and its ancestors below `within`:
 *  under an undrawn `within` the answer is then `true`, so pass one only where that cannot matter. */
export const isRendered = (el: HTMLElement, within?: Element | null): boolean => {
  if (el.localName === 'area') {
    const image = imageOfArea(el);
    return image !== null && isRendered(image, within);
  }
  if (typeof el.checkVisibility === 'function') return el.checkVisibility(NATIVE);
  const view = el.ownerDocument.defaultView;
  if (!view) return true;
  const own = view.getComputedStyle(el);
  if (own.visibility !== 'visible' || own.display === 'none') return false;
  for (let at = el.parentElement; at && at !== within; at = at.parentElement) {
    if (view.getComputedStyle(at).display === 'none') return false;
  }
  return true;
};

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
