// `containingBlock.browser.test.ts` checks these tables against where a browser puts the boxes.

/** The filters: they apply to every box, but hold nothing in the root (Filter Effects 1 and 2). */
const FILTERS = ['filter', 'backdrop-filter'];

/** The properties any value but `none` of which makes a box the containing block of a fixed descendant. */
const HOLDERS = [...FILTERS, 'transform', 'translate', 'rotate', 'scale', 'perspective', 'offset-path'];

/** The ones that contain layout or paint, which apply to no table row or group of rows either. */
const CONTAINERS = ['contain', 'content-visibility'];

/** `will-change` names that make a containing block for a fixed descendant, as the properties would. */
const WILL_CHANGE_HOLDERS = [...HOLDERS, 'contain', 'transform-style'];

const SVG = 'http://www.w3.org/2000/svg';

const willChange = (style: CSSStyleDeclaration): string[] =>
  style.getPropertyValue('will-change').split(',').map((name) => name.trim().replace(/^-webkit-/, ''));

/** Whether `style` makes `el`'s box the containing block of a fixed descendant, and so of an absolute one. */
function holdsFixed(el: Element, style: CSSStyleDeclaration, root: boolean, inline: boolean): boolean {
  const svg = el.namespaceURI === SVG;
  if (svg && el.localName === 'foreignObject') return true;
  const row = /^table-(row|header-group|footer-group)/.test(style.display);
  const applies = (name: string): boolean =>
    FILTERS.includes(name) ? !root : !inline && !(row && CONTAINERS.includes(name));
  const set = (name: string): boolean => !['', 'none'].includes(style.getPropertyValue(name));
  return HOLDERS.some((name) => applies(name) && set(name))
    || (applies('transform-style') && style.getPropertyValue('transform-style') === 'preserve-3d')
    || (applies('contain') && /paint|layout|strict|content/.test(style.getPropertyValue('contain')))
    || (applies('content-visibility') && /auto|hidden/.test(style.getPropertyValue('content-visibility')))
    || willChange(style).some((name) => WILL_CHANGE_HOLDERS.includes(name) && applies(name));
}

/** Whether `style` positions its box, or says it will. */
const isPositioned = (style: CSSStyleDeclaration): boolean =>
  // An empty computed position (jsdom's, for one never set) is its initial value, `static`.
  (style.position || 'static') !== 'static' || willChange(style).includes('position');

/**
 * Whether `el` is the containing block of a descendant positioned as `position`, where no element between them is. For
 * `fixed`, that is `el` holding fixed boxes in place of the viewport, as a transform or a filter has it do. An element
 * with `display: none` or `contents` contains no boxes. The root still generates a box with `display: contents`.
 * Pass `style`, its computed style, when it is read already.
 */
export function isContainingBlock(
  el: Element, position: string, style: CSSStyleDeclaration | undefined = el.ownerDocument.defaultView?.getComputedStyle(el),
): boolean {
  const root = el === el.ownerDocument.documentElement;
  const display = style?.display;
  if (display === 'none' || (!root && display === 'contents')) return false;
  const inline = el.namespaceURI !== SVG && !!display && /^(inline$|ruby)/.test(display);
  if (position !== 'fixed' && position !== 'absolute') return !inline;
  if (!style) return false;
  return (position === 'absolute' && isPositioned(style)) || holdsFixed(el, style, root, inline);
}
