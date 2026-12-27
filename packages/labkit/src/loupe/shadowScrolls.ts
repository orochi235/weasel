const CAPTURE = { capture: true, passive: true } as const;

/**
 * Calls `onScroll` for a scroll inside any open shadow root under `root`, nested ones included, which does not compose
 * out to the window: each root found now, and each one a later child-list change adds. Returns the detach.
 */
export function watchShadowScrolls(root: Element, onScroll: () => void): () => void {
  const watched = new Map<ShadowRoot, MutationObserver | null>();
  const search = (node: Node) => {
    const doc = node.ownerDocument ?? (node as Document);
    const walker = doc.createTreeWalker(node, 1 /* NodeFilter.SHOW_ELEMENT */);
    for (let el: Node | null = walker.currentNode; el; el = walker.nextNode()) {
      const shadow = (el as Partial<Element>).shadowRoot;
      if (shadow && !watched.has(shadow)) watch(shadow);
    }
  };
  const added = (records: MutationRecord[]) => {
    for (const record of records)
      for (const node of record.addedNodes) if (node.nodeType === 1) search(node);
  };
  const observe = (target: Node): MutationObserver | null => {
    const View = (target.ownerDocument?.defaultView ?? window) as typeof globalThis;
    if (typeof View.MutationObserver === 'undefined') return null;
    const observer = new View.MutationObserver(added);
    observer.observe(target, { childList: true, subtree: true });
    return observer;
  };
  const watch = (shadow: ShadowRoot) => {
    shadow.addEventListener('scroll', onScroll, CAPTURE);
    // A child-list change inside a shadow tree reaches no observer outside it.
    watched.set(shadow, observe(shadow));
    search(shadow);
  };
  search(root);
  const outer = observe(root);
  return () => {
    outer?.disconnect();
    for (const [shadow, observer] of watched) {
      shadow.removeEventListener('scroll', onScroll, CAPTURE);
      observer?.disconnect();
    }
    watched.clear();
  };
}
