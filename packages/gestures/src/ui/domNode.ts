// Duck-typed, not `instanceof`: an event from an iframe's document carries that window's `Element`.
/** Whether `target` is a DOM node, from this window's document or any other. */
export function isNode(target: EventTarget | null | undefined): target is Node {
  return typeof target === 'object' && target !== null && typeof (target as Partial<Node>).nodeType === 'number';
}

/** Whether `target` is an element, from this window's document or any other. */
export function isElement(target: EventTarget | null | undefined): target is Element {
  return typeof target === 'object' && target !== null && (target as Partial<Node>).nodeType === 1;
}

const HTML_NS = 'http://www.w3.org/1999/xhtml';

/** Whether `target` is the HTML element named `localName` (lowercase), in an HTML or an XHTML document, from any window. */
export function isHtmlElementNamed(target: EventTarget | null | undefined, localName: string): target is HTMLElement {
  return isElement(target) && target.localName === localName && target.namespaceURI === HTML_NS;
}

/** Whether `target` is an `<input>`, from this window's document or any other. */
export function isInputElement(target: EventTarget | null | undefined): target is HTMLInputElement {
  return isHtmlElementNamed(target, 'input');
}
