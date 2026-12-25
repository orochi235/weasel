import {
  composedParentOf,
  focusedElementOf,
  isElement,
  pressedElementOf,
} from '@weasel-js/gestures';
import { createEmitter, createHolds, createPart, type Holds } from '@weasel-js/registry';
import { useCallback, useSyncExternalStore } from 'react';

/** A document's mounted lab roots, the one a pointer last pressed in, and a way to hear either change. */
interface LabOwners {
  roots: Holds<Element>;
  /** The mounted lab a press last landed in; `null` for a press in none, or once that lab is gone. */
  pressed: Element | null;
  changes: ReturnType<typeof createEmitter>;
}

const ownersOf = createPart(
  (_doc: Document): LabOwners => ({
    roots: createHolds(),
    pressed: null,
    changes: createEmitter(),
  }),
);

/** The nearest mounted lab root holding `el`, through shadow roots and slots, or `null`. */
function labOf(owners: LabOwners, el: Element | null): Element | null {
  for (let at = el; at; at = composedParentOf(at)) if (owners.roots.has(at)) return at;
  return null;
}

/**
 * Whether a key reaching `root`'s page is for `root`'s lab: the mounted lab holding focus, or, with focus on none,
 * the mounted lab last pressed in. Focus inside a shadow root counts where it really is, not at the host. A key with
 * neither inside any mounted lab is every lab's, as on a page with one.
 */
export function labOwnsKeys(root: Element): boolean {
  const doc = root.ownerDocument;
  const owners = ownersOf(doc);
  const focused = focusedElementOf(doc.activeElement);
  const held = focused && focused !== doc.body && focused !== doc.documentElement;
  const lab = held ? labOf(owners, focused) : owners.pressed;
  return !lab || lab === root;
}

/** The document holding `root` and every shadow root between them, innermost first. */
function focusScopesOf(root: Element): (Document | ShadowRoot)[] {
  const scopes: (Document | ShadowRoot)[] = [];
  for (let node = root.getRootNode(); ; node = (node as ShadowRoot).host.getRootNode()) {
    if (node.nodeType === Node.DOCUMENT_NODE) return [...scopes, node as Document];
    if (node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE || !(node as ShadowRoot).host) {
      // Detached: only the document hears anything of it.
      return [...scopes, root.ownerDocument];
    }
    scopes.push(node as ShadowRoot);
  }
}

/** Mount `root` as a lab of its document and hear what can move a key's lab there: a press, which is noted first,
 *  focus moving, and a lab arriving or leaving. Returns what unmounts it. */
function subscribeOwner(root: Element, notify: () => void): () => void {
  const doc = root.ownerDocument;
  const owners = ownersOf(doc);
  const press = (e: Event): void => {
    const at = pressedElementOf(e);
    owners.pressed = labOf(owners, isElement(at) ? at : null);
    notify();
  };
  // Focus has not landed anywhere yet while `focusout` runs.
  const left = (): void => queueMicrotask(notify);
  // Focus moving between two elements of one shadow root never reaches the document: retargeted, it would be the
  // host leaving for itself. So focus is heard on every shadow root above `root` too.
  const scopes = focusScopesOf(root);
  doc.addEventListener('pointerdown', press, true);
  for (const scope of scopes) {
    scope.addEventListener('focusin', notify, true);
    scope.addEventListener('focusout', left, true);
  }
  const off = owners.changes.subscribe(notify);
  const unmount = owners.roots.hold(root);
  owners.changes.emit();
  return () => {
    doc.removeEventListener('pointerdown', press, true);
    for (const scope of scopes) {
      scope.removeEventListener('focusin', notify, true);
      scope.removeEventListener('focusout', left, true);
    }
    off();
    unmount();
    if (owners.pressed === root && !owners.roots.has(root)) owners.pressed = null;
    // The lab that went may have held the key: the rest may answer it now.
    owners.changes.emit();
  };
}

const NO_SUBSCRIBE = (): (() => void) => () => {};

/** {@link labOwnsKeys} for `root`, kept current as focus moves, presses land, and labs come and go on its page. With
 *  no root, true. */
export function useOwnsPageKeys(root: Element | null): boolean {
  const subscribe = useCallback(
    (notify: () => void) => (root ? subscribeOwner(root, notify) : NO_SUBSCRIBE()),
    [root],
  );
  return useSyncExternalStore(
    subscribe,
    () => (root ? labOwnsKeys(root) : true),
    () => true,
  );
}
