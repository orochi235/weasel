/** The element `el` is drawn and laid out inside: the slot it is assigned to, else its parent, and a shadow root's
 *  host above the root's own children. */
export function drawnParentOf(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  const parent = el.parentNode;
  if (parent?.nodeType === Node.DOCUMENT_FRAGMENT_NODE) return (parent as ShadowRoot).host ?? null;
  return el.parentElement;
}
