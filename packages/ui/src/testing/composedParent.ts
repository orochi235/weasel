/** The element from which a node inherits styles, including across a slot or shadow boundary. */
export function composedParent(node: Element | Text): Element | null {
  return node.assignedSlot ?? node.parentElement ?? (
    node.parentNode instanceof ShadowRoot ? node.parentNode.host : null
  );
}
