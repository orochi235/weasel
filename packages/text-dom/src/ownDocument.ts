/**
 * The document and shadow root a node lives in, which text-dom works in rather than the script's own: an editor can be
 * mounted in a same-origin iframe, whose nodes fail the script window's `instanceof` tests and whose selection is its
 * own, or in a shadow root, whose nodes the document's selection and focus show only as their host.
 */
import { focusedElementOf } from '@weasel-js/gestures';

export const isNode = (v: unknown): v is Node => typeof (v as Node | null)?.nodeType === 'number';
export const isElement = (n: Node | EventTarget | null | undefined): n is Element => (n as Node | null)?.nodeType === 1;
export const isText = (n: Node | null | undefined): n is Text => n?.nodeType === 3;
export const isHtmlElement = (n: Node | null | undefined): n is HTMLElement =>
  isElement(n) && n.namespaceURI === 'http://www.w3.org/1999/xhtml';

/** The document `node` belongs to. */
export const docOf = (node: Node): Document => node.ownerDocument ?? document;

/** The shadow root `node` is in, if any. */
export function shadowOf(node: Node): ShadowRoot | null {
  const root = node.getRootNode();
  return 'host' in root ? (root as ShadowRoot) : null;
}

/** The selection to write for `node`: its shadow root's own where the engine keeps one, else its document's. */
export function selectionIn(node: Node): Selection | null {
  const root = shadowOf(node) as (ShadowRoot & { getSelection?: () => Selection | null }) | null;
  return root?.getSelection?.() ?? docOf(node).getSelection();
}

/** A selection's range, and the end of it the focus is at. */
export interface SelectedRange {
  readonly range: Range;
  readonly focusNode: Node;
  readonly focusOffset: number;
}

/** The selection as it stands inside `el`, or `null` when either end is outside. */
export function selectedIn(el: Element): SelectedRange | null {
  const sel = selectionIn(el);
  if (!sel || sel.rangeCount === 0) return null;
  const own = sel.getRangeAt(0);
  if (el.contains(own.startContainer) && el.contains(own.endContainer) && sel.focusNode) {
    return { range: own, focusNode: sel.focusNode, focusOffset: sel.focusOffset };
  }
  // An engine whose roots have no selection of their own names the host above, and the inside only when asked for it.
  const root = shadowOf(el);
  const composed = root ? sel.getComposedRanges?.({ shadowRoots: [root] })[0] : undefined;
  if (!composed || !el.contains(composed.startContainer) || !el.contains(composed.endContainer)) return null;
  const range = docOf(el).createRange();
  range.setStart(composed.startContainer, composed.startOffset);
  range.setEnd(composed.endContainer, composed.endOffset);
  return sel.direction === 'backward'
    ? { range, focusNode: range.startContainer, focusOffset: range.startOffset }
    : { range, focusNode: range.endContainer, focusOffset: range.endOffset };
}

/** The element that has focus in `node`'s document, inside whatever shadow roots hold it. */
export function focusedIn(node: Node): Element | null {
  // Its own root first: a closed one is not reached from the document.
  return focusedElementOf(shadowOf(node)?.activeElement ?? docOf(node).activeElement);
}

/** `el`, then the host of each shadow root around it. */
export function* withHosts(el: Element | null): Generator<Element> {
  for (let at = el; at; at = shadowOf(at)?.host ?? null) yield at;
}
