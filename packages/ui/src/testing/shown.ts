import { composedParent } from './composedParent';

const REPLACED = new Set(['img', 'video', 'canvas', 'iframe', 'embed', 'object', 'input', 'textarea', 'select']);

/**
 * Whether a reader can see `el`: drawn, under no box at zero opacity, and inside no box that clips its content to the
 * 1px or less a visually hidden element keeps (React Aria's native `<select>` behind its own). A thin box that does
 * not clip hides nothing, and an inline box clips nothing unless it is a replaced element, such as an `<img>`.
 */
export function shown(el: Element): boolean {
  if (getComputedStyle(el).visibility === 'hidden') return false;
  for (let at: Element | null = el; at; at = composedParent(at)) {
    const parent = composedParent(at);
    if (parent?.localName === 'details' && !parent.hasAttribute('open') && at !== parent.querySelector(':scope > summary')) return false;
    const style = getComputedStyle(at);
    if (style.display === 'none' || style.contentVisibility === 'hidden') return false;
    if (style.display === 'contents') continue;
    if (Number(style.opacity) === 0) return false;
    if (style.display === 'inline' && !REPLACED.has(at.localName)) continue;
    const box = at.getBoundingClientRect();
    if ((box.width <= 1 && style.overflowX !== 'visible') || (box.height <= 1 && style.overflowY !== 'visible')) return false;
  }
  return true;
}
