import { observeLaidOut, watchResize } from '@weasel-js/react';

/** Every element in `nodes` and below them, in open shadow roots too. */
function* elementsIn(nodes: Iterable<Node>): Generator<Element> {
  for (const node of nodes) {
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    for (const el of [node as Element, ...(node as Element).querySelectorAll('*')]) {
      yield el;
      if (el.shadowRoot) yield* elementsIn(el.shadowRoot.children);
    }
  }
}

/** Whether `node` is in `el`, or in a shadow root inside it. */
function holds(el: Element, node: Node): boolean {
  for (let at: Node | undefined = node; at; at = (at.getRootNode() as Partial<ShadowRoot>).host) if (el.contains(at)) return true;
  return false;
}

/**
 * Calls `changed` on whatever can change how far `el`'s content reaches: `el` or anything inside it resizing, its
 * content changing, open shadow roots included, and its document's fonts loading. Answers what stops it. Unheard: a
 * closed shadow root's content, and a shadow root attached to an element already inside, with no other change to the
 * DOM around it.
 */
export function watchContent(el: Element, changed: () => void): () => void {
  // Padding or a border can grow with the content box still, and the content box with the border box still.
  const unwatchOwn = [watchResize(el, changed), watchResize(el, changed, { box: 'border-box' })];
  // Content deeper down can spill past a child whose box stays put, and can grow with no change to the DOM, as an
  // image does once it has loaded.
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => changed());
  const trees = new Map<Node, MutationObserver>();
  const watchTree = (tree: Node) => {
    if (trees.has(tree)) return;
    const observer = new MutationObserver((records) => {
      releaseRemoved(records);
      for (const { addedNodes } of records) observe(Array.from(addedNodes).filter((node) => holds(el, node)));
      changed();
    });
    observer.observe(tree, { childList: true, subtree: true, attributes: true, characterData: true });
    trees.set(tree, observer);
  };
  const observe = (nodes: Iterable<Node>) => {
    for (const at of elementsIn(nodes)) {
      if (sizes) observeLaidOut(sizes, at, { box: 'border-box' });
      if (at.shadowRoot) watchTree(at.shadowRoot);
    }
  };
  const release = (at: Element) => {
    sizes?.unobserve(at);
    if (!at.shadowRoot) return;
    const observer = trees.get(at.shadowRoot);
    if (!observer) return;
    trees.delete(at.shadowRoot);
    const pending = observer.takeRecords();
    observer.disconnect();
    releaseRemoved(pending);
  };
  const releaseRemoved = (records: MutationRecord[]) => {
    for (const { removedNodes } of records) {
      for (const at of elementsIn(removedNodes)) if (!holds(el, at)) release(at);
    }
  };
  watchTree(el);
  observe(el.children);
  if (el.shadowRoot) {
    watchTree(el.shadowRoot);
    observe(el.shadowRoot.children);
  }
  // A swapped font can widen inline text, which no observer reports.
  const fonts = (el.ownerDocument as Partial<Document>).fonts;
  fonts?.addEventListener('loadingdone', changed);
  return () => {
    for (const observer of trees.values()) observer.disconnect();
    for (const unwatch of unwatchOwn) unwatch();
    sizes?.disconnect();
    fonts?.removeEventListener('loadingdone', changed);
  };
}
