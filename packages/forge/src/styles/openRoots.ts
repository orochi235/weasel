/** Every open shadow root in `el`'s tree, and in theirs: a MutationObserver does not cross into one, nor does an event that is not composed. */
export function openRootsIn(el: Element): ShadowRoot[] {
  const out: ShadowRoot[] = [];
  const visit = (tree: Element | ShadowRoot) => {
    const all = tree.querySelectorAll('*');
    for (const at of tree.nodeType === Node.ELEMENT_NODE ? [tree as Element, ...all] : all) {
      if (!at.shadowRoot) continue;
      out.push(at.shadowRoot);
      visit(at.shadowRoot);
    }
  };
  visit(el);
  return out;
}
