/** The properties any value but `none` of which makes a box the containing block of a fixed descendant. */
const HOLDERS = ['transform', 'translate', 'rotate', 'scale', 'perspective', 'filter', 'backdrop-filter', 'offset-path'];

/** Of those, the ones that make no containing block on the root element (Filter Effects 1 and 2). */
const ROOT_EXEMPT = ['filter', 'backdrop-filter'];

/** `will-change` names that make a containing block for a fixed descendant, as the properties would. */
const WILL_CHANGE_HOLDERS = [...HOLDERS, 'contain', 'transform-style'];

/** Whether `style` makes its box the containing block of a fixed descendant, and so of an absolute one. */
function holdsFixed(style: CSSStyleDeclaration, root: boolean): boolean {
  const exempt = (name: string): boolean => root && ROOT_EXEMPT.includes(name);
  const willChange = style.getPropertyValue('will-change').split(',').map((name) => name.trim());
  return HOLDERS.some((name) => !exempt(name) && !['', 'none'].includes(style.getPropertyValue(name)))
    || style.getPropertyValue('transform-style') === 'preserve-3d'
    || willChange.some((name) => !exempt(name) && WILL_CHANGE_HOLDERS.includes(name))
    || /paint|layout|strict|content/.test(style.getPropertyValue('contain'))
    // Each applies layout containment: a size container, and content-visibility at any value but visible.
    || /size/.test(style.getPropertyValue('container-type'))
    || /auto|hidden/.test(style.getPropertyValue('content-visibility'));
}

/**
 * Whether `el` is the containing block of a descendant positioned as `position`, where no element between them is. For
 * `fixed`, that is `el` holding fixed boxes in place of the viewport, as a transform or a filter has it do. An element
 * with `display: contents` draws no box, so it contains none whatever else its style says; the root always draws one.
 * Pass `style`, its computed style, when it is read already.
 */
export function isContainingBlock(
  el: Element, position: string, style: CSSStyleDeclaration | undefined = el.ownerDocument.defaultView?.getComputedStyle(el),
): boolean {
  const root = el === el.ownerDocument.documentElement;
  if (!root && style?.display === 'contents') return false;
  if (position !== 'fixed' && position !== 'absolute') return true;
  if (!style) return false;
  // An empty computed position (jsdom's, for one never set) is its initial value, `static`.
  return (position === 'absolute' && (style.position || 'static') !== 'static') || holdsFixed(style, root);
}
