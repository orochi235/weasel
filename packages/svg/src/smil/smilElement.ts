/**
 * What an SVG animation element says about itself, read alike by the clip it becomes and by the
 * parse that records what it animates: its name, the element it animates, and how it adds to what is under it.
 */
import { hrefElement } from '../references/fragment';
import { imageHref } from '../read/readImage';
import { tagOf } from '../read/svgTag';
import { idOf } from '../read/elementId';

/** The tags of SVG's animation elements, as {@link tagOf} reads them. */
export const SMIL_TAGS = ['animate', 'set', 'animatetransform', 'animatecolor', 'animatemotion'];

/** `el`'s `href`, or its `xlink:href`; null with neither. */
export const hrefOf = (el: Element): string | null => imageHref(el)?.trim() ?? null;

/** The element animation `el` animates: the one its `href` names in this document, or with no `href` its parent.
 *  Null where its `href` names none here, another document's among them. */
export function smilTargetOf(el: Element): Element | null {
  return hrefOf(el) === null ? el.parentElement : hrefElement(el) ?? null;
}

/** How an animation adds to what is under it: `sum` onto the underlying value, as `additive="sum"` and every `by`-only
 *  animation do, and `accumulate` each repeat onto the last's end, both ignored for a `set` and a `to` animation, as
 *  SMIL ignores them. `byOnly` for a `by`-only animation, whose values start at the underlying value. */
export function addsOf(el: Element): { sum: boolean; accumulate: boolean; byOnly: boolean } {
  const has = (name: string) => el.hasAttribute(name);
  const free = tagOf(el) !== 'set' && !(has('to') && !has('values') && !has('from'));
  const byOnly = has('by') && !has('values') && !has('from') && !has('to');
  return { sum: free && (byOnly || el.getAttribute('additive') === 'sum'), accumulate: free && el.getAttribute('accumulate') === 'sum', byOnly };
}

/** Named once, for the track that moves it and every warning about it: its id, or with none, what it moves. */
export function nameOf(el: Element): string {
  const id = idOf(el);
  if (id) return `#${id}`;
  const what = tagOf(el) === 'animatetransform' ? `type="${el.getAttribute('type') ?? 'translate'}"` : `attributeName="${el.getAttribute('attributeName') ?? ''}"`;
  const around = el.parentElement ? idOf(el.parentElement) : '';
  const on = hrefOf(el) ?? (around ? `#${around}` : null);
  return tagOf(el) === 'animatemotion' ? `<animateMotion>${on ? ` on ${on}` : ''}` : `<${el.tagName} ${what}>${on ? ` on ${on}` : ''}`;
}
