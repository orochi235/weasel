import { drawnParentOf } from './drawnParentOf';

// `checkVisibilityCSS` is the option's first name, which browsers before `visibilityProperty` read instead.
const NATIVE: CheckVisibilityOptions = { visibilityProperty: true, checkVisibilityCSS: true };

/** Whether `el` is drawn: no `display: none` on it or above it, and not `visibility` hidden or collapsed. An image
 *  map's `<area>` has no box of its own and is drawn as the image using its map is.
 *  Under an undrawn `within`, only `el` and its ancestors below `within` are read, so showing `within` later finds
 *  `el` as it will be drawn then; where `checkVisibility` is missing (jsdom), only they are read anyway. */
export const isRendered = (el: HTMLElement, within?: Element | null): boolean => {
  if (el.localName === 'area') {
    return areaIsRendered(el, within);
  }
  if (typeof el.checkVisibility === 'function') {
    if (el.checkVisibility(NATIVE)) return true;
    if (!within) return false;
  }
  return drawnBelow(el, within);
};

/** Whether `el` is drawn, reading its style and its ancestors' only up to `within`. */
function drawnBelow(el: HTMLElement, within: Element | null | undefined): boolean {
  const view = el.ownerDocument.defaultView;
  if (!el.isConnected) return false;
  if (!view) return true;
  const own = view.getComputedStyle(el);
  if (own.display === 'none' || own.display === 'contents') return false;
  const hidden = own.visibility !== 'visible';
  if (hidden && !within) return false;
  let inherited = true;
  let at: Element | null = el;
  for (; at && at !== within; at = drawnParentOf(at)) {
    const style = at === el ? own : view.getComputedStyle(at);
    const inline = (at as HTMLElement | SVGElement).style?.visibility;
    if (hidden && (style.visibility !== own.visibility || inline === 'hidden' || inline === 'collapse')) inherited = false;
    // `content-visibility: hidden` lays the ancestor out but skips drawing what it holds.
    if (style.display === 'none' || (at !== el && style.getPropertyValue('content-visibility') === 'hidden')) return false;
  }
  if (!hidden) return true;
  if (!at || view.getComputedStyle(at).visibility === 'visible') return false;
  if (typeof at.animate === 'function') {
    const showing = at.animate([{ visibility: 'visible' }, { visibility: 'visible' }], { duration: 1, fill: 'both' });
    try {
      if (view.getComputedStyle(at).visibility === 'visible') return view.getComputedStyle(el).visibility === 'visible';
    } finally {
      showing.cancel();
    }
  }
  return inherited && view.getComputedStyle(at).visibility === own.visibility;
}

function areaIsRendered(area: HTMLElement, within?: Element | null): boolean {
  const map = area.closest('map');
  const name = map?.getAttribute('name') || map?.id;
  if (!name) return false;
  const ref = `#${name}`;
  for (const img of (area.getRootNode() as ParentNode).querySelectorAll<HTMLElement>('img[usemap]')) {
    if (img.getAttribute('usemap') === ref && isRendered(img, within)) return true;
  }
  return false;
}
