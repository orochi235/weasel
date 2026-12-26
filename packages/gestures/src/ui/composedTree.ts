/** The parent `n` is laid out in: its slot when it is slotted, the host when its parent is a shadow root. */
export function flatParentOf(n: Node): Element | null {
  const slot = (n as Partial<Element>).assignedSlot;
  if (slot) return slot;
  if (n.parentElement) return n.parentElement;
  const p = n.parentNode;
  // Only a shadow root's `host` is a node: a detached `<a>` topping its subtree has a URL string there.
  return p?.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? (p as Partial<ShadowRoot>).host ?? null : null;
}

/** Whether `inner` is `outer` or inside it as laid out: what sits in a shadow root counts as inside its host, and
 *  what is slotted counts as inside its slot, a slot in a closed shadow root included. */
export function containsComposed(outer: Node, inner: Node): boolean {
  for (let n: Node | null = inner; n; n = flatParentOf(n)) if (outer.contains(n)) return true;
  return slottedIn(outer, inner);
}

/** Whether `inner` or a node it is laid out in is assigned to a slot within `outer`. Only a closed shadow root needs
 *  asking: a node slotted there has no `assignedSlot` to walk, though code inside the root can reach the slot. */
function slottedIn(outer: Node, inner: Node): boolean {
  const root = outer.getRootNode() as Partial<ShadowRoot>;
  if (root.mode !== 'closed' || outer.nodeType !== Node.ELEMENT_NODE) return false;
  const slots = [...(outer as Element).querySelectorAll('slot')];
  if ((outer as Element).localName === 'slot') slots.push(outer as HTMLSlotElement);
  if (slots.length === 0) return false;
  const assigned = new Set(slots.flatMap((slot) => slot.assignedNodes({ flatten: true })));
  for (let n: Node | null = inner; n; n = flatParentOf(n)) if (assigned.has(n)) return true;
  return false;
}
