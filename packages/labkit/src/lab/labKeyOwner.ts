import {
  composedParentOf,
  focusedElementOf,
  isElement,
  pressedElementOf,
} from '@weasel-js/gestures';
import { createEmitter, createPart } from '@weasel-js/registry';
import { useCallback, useSyncExternalStore } from 'react';

/** A document's mounted lab roots, the one a pointer last pressed in, and a way to hear either change. */
interface LabOwners {
  roots: Set<Element>;
  /** The mounted lab a press last landed in; `null` for a press in none, or once that lab is gone. */
  pressed: Element | null;
  changes: ReturnType<typeof createEmitter>;
}

const ownersOf = createPart(
  (_doc: Document): LabOwners => ({ roots: new Set(), pressed: null, changes: createEmitter() }),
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
  doc.addEventListener('pointerdown', press, true);
  doc.addEventListener('focusin', notify, true);
  doc.addEventListener('focusout', left, true);
  const off = owners.changes.subscribe(notify);
  owners.roots.add(root);
  owners.changes.emit();
  return () => {
    doc.removeEventListener('pointerdown', press, true);
    doc.removeEventListener('focusin', notify, true);
    doc.removeEventListener('focusout', left, true);
    off();
    owners.roots.delete(root);
    if (owners.pressed === root) owners.pressed = null;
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
