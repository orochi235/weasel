/** The parent `n` is laid out in: its slot when it is slotted, the host when its parent is a shadow root. */
export function flatParentOf(n: Node): Element | null {
  const slot = (n as Partial<Element>).assignedSlot;
  if (slot) return slot;
  if (n.parentElement) return n.parentElement;
  const p = n.parentNode;
  // Only a shadow root's `host` is a node: a detached `<a>` topping its subtree has a URL string there.
  return p?.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? (p as Partial<ShadowRoot>).host ?? null : null;
}

/**
 * {@link flatParentOf} as code holding `from` sees it. A node slotted in a closed shadow root has no `assignedSlot`, but
 * the root's own slots say what is assigned to them, and a node inside that root reaches it. So where `from` sits in
 * the closed root `n` is slotted into, the answer is that slot rather than the host.
 */
export function flatParentSeenFrom(from: Node | null): (n: Node) => Element | null {
  const closed = closedRootsAround(from);
  if (closed.length === 0) return flatParentOf;
  return (n) => {
    const root = (n as Partial<Element>).assignedSlot ? undefined : closed.find(({ host }) => host === n.parentNode);
    const slot = root && [...root.querySelectorAll('slot')].find((s) => (s.assignedNodes() as Node[]).includes(n));
    return slot ?? flatParentOf(n);
  };
}

/** The closed shadow roots `n` is inside of, innermost first. */
function closedRootsAround(n: Node | null): ShadowRoot[] {
  const roots: ShadowRoot[] = [];
  let root = n?.getRootNode() as Partial<ShadowRoot> | undefined;
  while (root?.nodeType === Node.DOCUMENT_FRAGMENT_NODE && root.host) {
    if (root.mode === 'closed') roots.push(root as ShadowRoot);
    root = root.host.getRootNode() as Partial<ShadowRoot>;
  }
  return roots;
}

/** Whether `inner` is `outer` or inside it as laid out: what sits in a shadow root counts as inside its host, and
 *  what is slotted counts as inside its slot, a slot in a closed shadow root included. */
export function containsComposed(outer: Node, inner: Node): boolean {
  const parentOf = flatParentSeenFrom(outer);
  for (let n: Node | null = inner; n; n = parentOf(n)) if (outer.contains(n)) return true;
  return false;
}
