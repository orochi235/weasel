import { isHtmlElement } from '../ownDocument';

/** What `el` declares for `property`, in lower case: in its `style`, or else in an SVG element's presentation attribute;
 *  empty where it declares nothing. */
export function ownCss(el: Element, property: string): string {
  // Not every engine gives a MathML element a `style`.
  const { style } = el as Partial<ElementCSSInlineStyle>;
  const value = style?.getPropertyValue(property) || (isSvgElement(el) ? el.getAttribute(property) : null);
  return (value ?? '').trim().toLowerCase();
}

export const isSvgElement = (el: Element): boolean => el.namespaceURI === 'http://www.w3.org/2000/svg';

/** Whether `el` is the outermost element of a drawing or a formula, which the page around it lays out. */
export const isForeignRoot = (el: Element): boolean =>
  !isHtmlElement(el) && el.parentElement?.namespaceURI !== el.namespaceURI;
