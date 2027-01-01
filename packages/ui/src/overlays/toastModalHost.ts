import { useCallback, useSyncExternalStore } from 'react';
import { createEmitter, createPart } from '@weasel-js/registry';

const MODAL = 'dialog:modal';
const noHost = (): null => null;
const noop = (): void => {};

type Contained = { root: Element; content: HTMLElement };

function initialNativeStack(doc: Document): Element[] {
  const open = [...doc.querySelectorAll(MODAL)];
  const top = doc.activeElement?.closest(MODAL) ?? doc.elementFromPoint?.(0, 0)?.closest(MODAL);
  if (!top) return open;
  return [...open.filter((dialog) => dialog !== top), top];
}

function createModalHosts(doc: Document) {
  const changed = createEmitter();
  const contained: Contained[] = [];
  let native: Element[] = [];
  let observer: MutationObserver | null = null;

  function watchNative(): void {
    const win = doc.defaultView;
    if (typeof win?.HTMLDialogElement?.prototype.showModal !== 'function' || !win.CSS?.supports('selector(dialog:modal)')) return;
    native = initialNativeStack(doc);
    observer = new MutationObserver((records) => {
      const before = native.at(-1);
      for (const { type, target } of records) {
        if (type !== 'attributes') continue;
        const dialog = target as Element;
        if (dialog.localName !== 'dialog') continue;
        const index = native.indexOf(dialog);
        if (index !== -1) native.splice(index, 1);
        if (dialog.matches(MODAL)) native.push(dialog);
      }
      for (let i = native.length - 1; i >= 0; i--) {
        const dialog = native[i]!;
        if (!dialog.isConnected || !dialog.matches(MODAL)) native.splice(i, 1);
      }
      if (before !== native.at(-1)) changed.emit();
    });
    observer.observe(doc, { childList: true, subtree: true, attributeFilter: ['open'] });
  }

  return {
    read(base: Element): Element | null {
      const dialog = native.at(-1);
      for (let i = contained.length - 1; i >= 0; i--) {
        const { root, content } = contained[i]!;
        if (root.contains(base) && (!dialog || dialog.contains(content))) return content.contains(base) ? null : content;
      }
      return dialog && !dialog.contains(base) ? dialog : null;
    },
    subscribe(listener: () => void): () => void {
      if (changed.size === 0) watchNative();
      const release = changed.subscribe(listener);
      return () => {
        release();
        if (changed.size > 0) return;
        observer?.disconnect();
        observer = null;
        native = [];
      };
    },
    hold(root: Element, content: HTMLElement): () => void {
      const entry = { root, content };
      contained.push(entry);
      changed.emit();
      return () => {
        const index = contained.indexOf(entry);
        if (index >= 0) contained.splice(index, 1);
        changed.emit();
      };
    },
  };
}

const modalHostsOf = createPart(createModalHosts);

/** A contained modal is a host for viewport toasts whose usual portal is in its viewport. */
export function holdContainedToastHost(root: Element, content: HTMLElement): () => void {
  return modalHostsOf(root.ownerDocument).hold(root, content);
}

/** The modal subtree an unassigned toast joins while its ordinary host would be inert. */
export function useToastModalHost(base: Element | undefined): Element | null {
  const doc = base?.ownerDocument;
  const subscribe = useCallback((changed: () => void) => doc ? modalHostsOf(doc).subscribe(changed) : noop, [doc]);
  const read = useCallback(() => base ? modalHostsOf(base.ownerDocument).read(base) : null, [base]);
  return useSyncExternalStore(subscribe, read, noHost);
}
