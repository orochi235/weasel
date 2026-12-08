import { useCallback, useSyncExternalStore } from 'react';

const LAB_ROOT = '.lk-lab';

/** The element a pointer last pressed, per document. */
const pressedIn = new WeakMap<Document, Element>();

const isElement = (node: EventTarget | null): node is Element =>
  node !== null && (node as Node).nodeType === Node.ELEMENT_NODE;

/**
 * Whether a key reaching `root`'s page is for `root`'s lab: the lab holding focus, or, with focus on none, the lab
 * last pressed in. A key with neither inside any lab is every lab's, as on a page with one.
 */
export function labOwnsKeys(root: Element): boolean {
  const doc = root.ownerDocument;
  const focused = doc.activeElement;
  const held = focused && focused !== doc.body && focused !== doc.documentElement;
  const lab = (held ? focused : pressedIn.get(doc))?.closest(LAB_ROOT);
  return !lab || lab === root;
}

/** Hear what can move a key's lab on `doc`: a press, which is noted first, and focus moving. */
function subscribeOwner(doc: Document, notify: () => void): () => void {
  const press = (e: Event): void => {
    if (isElement(e.target)) pressedIn.set(doc, e.target);
    notify();
  };
  // Focus has not landed anywhere yet while `focusout` runs.
  const left = (): void => queueMicrotask(notify);
  doc.addEventListener('pointerdown', press, true);
  doc.addEventListener('focusin', notify, true);
  doc.addEventListener('focusout', left, true);
  return () => {
    doc.removeEventListener('pointerdown', press, true);
    doc.removeEventListener('focusin', notify, true);
    doc.removeEventListener('focusout', left, true);
  };
}

const NO_SUBSCRIBE = (): (() => void) => () => {};

/** {@link labOwnsKeys} for `root`, kept current as focus moves and presses land on its page. With no root, true. */
export function useOwnsPageKeys(root: Element | null): boolean {
  const subscribe = useCallback(
    (notify: () => void) => (root ? subscribeOwner(root.ownerDocument, notify) : NO_SUBSCRIBE()),
    [root],
  );
  return useSyncExternalStore(
    subscribe,
    () => (root ? labOwnsKeys(root) : true),
    () => true,
  );
}
