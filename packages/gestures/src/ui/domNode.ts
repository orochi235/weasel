// Duck-typed, not `instanceof`: an event from an iframe's document carries that window's `Element`.
/** Whether `target` is a DOM node, from this window's document or any other. */
export function isNode(target: EventTarget | null | undefined): target is Node {
  return typeof target === 'object' && target !== null && typeof (target as Partial<Node>).nodeType === 'number';
}

/** Whether `target` is an element, from this window's document or any other. */
export function isElement(target: EventTarget | null | undefined): target is Element {
  return typeof target === 'object' && target !== null && (target as Partial<Node>).nodeType === 1;
}

/** The document `target` belongs to: a node's own, a document itself, or a window's; null for any other target. */
export function documentOf(target: EventTarget | null | undefined): Document | null {
  if (isNode(target)) return target.nodeType === 9 ? (target as Document) : target.ownerDocument;
  const doc = (target as Partial<Window> | null | undefined)?.document;
  return isNode(doc) && doc.nodeType === 9 ? doc : null;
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

const CHILDLESS = new Set(['audio', 'br', 'canvas', 'embed', 'hr', 'iframe', 'img', 'input', 'meter', 'object', 'progress',
  'select', 'textarea', 'video', 'wbr']);

/** Whether an HTML element put inside `el` is drawn: not in a canvas, a control, or other replaced element, nor straight
 *  inside an SVG element. */
export function drawsHtmlChildren(el: Element, shadow = el.shadowRoot): boolean {
  if (el.namespaceURI !== HTML_NS || CHILDLESS.has(el.localName)) return false;
  return !shadow || (shadow.slotAssignment !== 'manual' && !!shadow.querySelector('slot:not([name]), slot[name=""]'));
}

/** The element above `el` as it is drawn: the slot it is assigned to, or its parent, stepping out of a shadow root to
 *  its host. A closed root's slot is hidden, so an element slotted there steps to its light-DOM parent. */
export function composedParentOf(el: Element): Element | null {
  const slot = el.assignedSlot;
  if (slot) return slot;
  const parent = el.parentNode;
  if (parent?.nodeType === 11) return (parent as ShadowRoot).host ?? null;
  return isElement(parent) ? parent : null;
}
