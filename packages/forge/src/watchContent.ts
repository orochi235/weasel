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

const motionEvents = [
  'transitionrun', 'transitionend', 'transitioncancel',
  'animationstart', 'animationiteration', 'animationend', 'animationcancel',
];

/**
 * Calls `changed` when layout, DOM changes, fonts, stylesheet loads, or CSS motion events can change how far
 * `el`'s content reaches. Unheard: motion between its events, closed shadow content, and a shadow root attached
 * to an element already inside with no other change to the surrounding DOM.
 */
export function watchContent(el: Element, changed: () => void): () => void {
  // Padding or a border can grow with the content box still, and the content box with the border box still.
  const unwatchOwn = [watchResize(el, changed), watchResize(el, changed, { box: 'border-box' })];
  // Content deeper down can spill past a child whose box stays put, and can grow with no change to the DOM, as an
  // image does once it has loaded.
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => changed());
  // Observed from the next task on. A story can mount an element inside another observer's delivery, and one begun there
  // no deeper than the element being delivered is skipped, which Chrome raises as a ResizeObserver loop.
  const waiting = new Set<Element>();
  let start: ReturnType<typeof setTimeout> | undefined;
  const observeSoon = (at: Element) => {
    if (!sizes) return;
    waiting.add(at);
    start ??= setTimeout(() => {
      start = undefined;
      for (const next of waiting) observeLaidOut(sizes, next, { box: 'border-box' });
      waiting.clear();
    }, 0);
  };
  const doc = el.ownerDocument;
  const stylesheetLoaded = (event: Event) => {
    const link = event.target as HTMLLinkElement | null;
    if (link?.localName === 'link' && link.relList.contains('stylesheet')) changed();
  };
  const motionChanged = (event: Event) => {
    if (event.target === event.composedPath()[0]) changed();
  };
  const trees = new Map<Node, { observer: MutationObserver; disconnect: () => void }>();
  const watchTree = (tree: Node) => {
    if (trees.has(tree)) return;
    const observer = new MutationObserver((records) => {
      releaseRemoved(records);
      for (const { addedNodes } of records) observe(Array.from(addedNodes).filter((node) => holds(el, node)));
      changed();
    });
    observer.observe(tree, { childList: true, subtree: true, attributes: true, characterData: true });
    for (const event of motionEvents) tree.addEventListener(event, motionChanged);
    if (tree !== el) tree.addEventListener('load', stylesheetLoaded, true);
    trees.set(tree, {
      observer,
      disconnect: () => {
        observer.disconnect();
        for (const event of motionEvents) tree.removeEventListener(event, motionChanged);
        if (tree !== el) tree.removeEventListener('load', stylesheetLoaded, true);
      },
    });
  };
  const observe = (nodes: Iterable<Node>) => {
    for (const at of elementsIn(nodes)) {
      observeSoon(at);
      if (at.shadowRoot) watchTree(at.shadowRoot);
    }
  };
  const release = (at: Element) => {
    waiting.delete(at);
    sizes?.unobserve(at);
    if (!at.shadowRoot) return;
    const tree = trees.get(at.shadowRoot);
    if (!tree) return;
    trees.delete(at.shadowRoot);
    const pending = tree.observer.takeRecords();
    tree.disconnect();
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
  const ancestors = new MutationObserver(changed);
  const parent = (node: Element) => node.parentElement ?? (node.getRootNode() as Partial<ShadowRoot>).host;
  for (let at = parent(el); at; at = parent(at)) ancestors.observe(at, { attributes: true });
  doc.addEventListener('load', stylesheetLoaded, true);
  // A swapped font can widen inline text, which no observer reports.
  const fonts = (doc as Partial<Document>).fonts;
  fonts?.addEventListener('loadingdone', changed);
  return () => {
    for (const tree of trees.values()) tree.disconnect();
    ancestors.disconnect();
    doc.removeEventListener('load', stylesheetLoaded, true);
    for (const unwatch of unwatchOwn) unwatch();
    clearTimeout(start);
    sizes?.disconnect();
    fonts?.removeEventListener('loadingdone', changed);
  };
}
