import { observeLaidOut, watchResize } from '@weasel-js/react';

/** Every element in `nodes` and below them. */
function* elementsIn(nodes: Iterable<Node>): Generator<Element> {
  for (const node of nodes) {
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    yield node as Element;
    yield* (node as Element).querySelectorAll('*');
  }
}

/** Calls `changed` whenever `el` or anything inside it resizes, and whenever its content changes. Answers what stops it. */
export function watchContent(el: Element, changed: () => void): () => void {
  const unwatchOwn = watchResize(el, changed);
  // Content deeper down can spill past a child whose box stays put, and can grow with no change to the DOM, as an
  // image does once it has loaded.
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => changed());
  const observe = (nodes: Iterable<Node>) => {
    if (sizes) for (const at of elementsIn(nodes)) observeLaidOut(sizes, at, { box: 'border-box' });
  };
  observe(el.children);
  const below = new MutationObserver((records) => {
    for (const { removedNodes } of records) for (const at of elementsIn(removedNodes)) if (!el.contains(at)) sizes?.unobserve(at);
    for (const { addedNodes } of records) observe(Array.from(addedNodes).filter((node) => el.contains(node)));
    changed();
  });
  below.observe(el, { childList: true, subtree: true, attributes: true, characterData: true });
  return () => {
    below.disconnect();
    unwatchOwn();
    sizes?.disconnect();
  };
}
