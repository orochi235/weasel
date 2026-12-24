// Anything drawn can be in another document (a popout) or a shadow root, so focus is read from the element asking,
// never from the ambient `document`.

/** The document or shadow root `el` is drawn in, where ids under it are looked up and its focus is read. */
export function rootOf(el: Node): Document | ShadowRoot {
  const root = el.getRootNode();
  if (root.nodeType === Node.DOCUMENT_NODE || (root.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in root)) {
    return root as Document | ShadowRoot;
  }
  return el.ownerDocument ?? document;
}

/** What has focus in the document or shadow root `el` is drawn in; null in a shadow root focus is outside of. */
export function activeNear(el: Node | null | undefined): Element | null {
  return (el ? rootOf(el) : document).activeElement;
}

/** Whether nothing on `el`'s page has focus, as once the element holding it is removed. */
export function focusIsNowhere(el: Node): boolean {
  const doc = el.ownerDocument ?? document;
  const active = doc.activeElement;
  return active === null || (active === doc.body && !active.matches(':focus'));
}
