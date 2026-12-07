/**
 * The document a node lives in, which text-dom works in rather than the script's own: an editor can be mounted in a
 * same-origin iframe, whose nodes fail the script window's `instanceof` tests and whose selection is its own.
 */

export const isNode = (v: unknown): v is Node => typeof (v as Node | null)?.nodeType === 'number';
export const isElement = (n: Node | EventTarget | null | undefined): n is Element => (n as Node | null)?.nodeType === 1;
export const isText = (n: Node | null | undefined): n is Text => n?.nodeType === 3;
export const isHtmlElement = (n: Node | null | undefined): n is HTMLElement =>
  isElement(n) && n.namespaceURI === 'http://www.w3.org/1999/xhtml';

/** The document `node` belongs to. */
export const docOf = (node: Node): Document => node.ownerDocument ?? document;

/** The selection of the document `node` belongs to. */
export const selectionIn = (node: Node): Selection | null => docOf(node).getSelection();
