/** The document, or the shadow root `el` is in: the tree its focus and the ids it refers to belong to. */
export function treeRootOf(el: Element): Document | ShadowRoot {
  const root = el.getRootNode();
  return 'activeElement' in root ? root as Document | ShadowRoot : el.ownerDocument;
}
