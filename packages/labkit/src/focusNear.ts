// A lab can be drawn in a shadow root, where the document's own `activeElement` names only the host.

const isShadowRoot = (root: Node): root is ShadowRoot =>
  root.nodeType === root.DOCUMENT_FRAGMENT_NODE && 'host' in root;

/** What has focus in the document or shadow root `el` is drawn in, or null where focus is outside it. */
export function activeNear(el: Element): Element | null {
  return (el.getRootNode() as Document | ShadowRoot).activeElement ?? null;
}

/** Whether nothing around `el` has focus, as once the element holding it is removed: only the body, or a shadow host
 *  `el` is drawn in. */
export function focusLost(el: Element): boolean {
  let host: Element | null = null;
  for (let at = el; ; at = host) {
    const active = activeNear(at);
    if (active && active !== host && active !== el.ownerDocument.body) return false;
    const root = at.getRootNode();
    if (!isShadowRoot(root)) return true;
    host = root.host;
  }
}
