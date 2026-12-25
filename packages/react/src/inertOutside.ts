import type { Claim } from '@weasel-js/registry';
import { claimAttribute } from './claimAttribute';

/**
 * Makes inert everything under `root` that holds none of `keep`, including an element that joins later, until the
 * returned undo. Each kept element is kept whole: nothing inside one is ever marked, so a kept element inside another,
 * or one beside a kept element inside a kept ancestor, stays live. `root` defaults to the body of the kept elements'
 * document.
 *
 * An element another holder (a modal, a lightbox) also holds inert stays so until the last of them lets go, and one
 * inert by some other hand is left as it was. So are overlays (`data-weasel-overlay`) that follow a kept branch, which
 * sit above it: a popover it opens, or a modal stacked on it, opened later or in the same render. An overlay before
 * every kept branch sits beneath them and goes inert with the rest.
 */
export function inertOutside(keep: readonly Element[], root?: Element): () => void {
  // Only the outermost kept elements decide anything: a member another contains is kept with it.
  const outer = keep.filter((el) => !keep.some((other) => other !== el && other.contains(el)));
  const made = new Map<Node, Claim<string>>();
  const hold = (el: Element): void => {
    if (!made.has(el)) made.set(el, claimAttribute(el, 'inert', ''));
  };
  const release = (el: Node): void => {
    made.get(el)?.release();
    made.delete(el);
  };
  const holdsKept = (el: Element): boolean => outer.some((kept) => el.contains(kept));
  const settle = (parent: Element): void => {
    const children = Array.from(parent.children);
    const any = children.some(holdsKept);
    let above = false;
    for (const child of children) {
      const branch = holdsKept(child);
      if (!any || branch || (above && child.hasAttribute('data-weasel-overlay'))) release(child);
      else hold(child);
      if (branch) above = true;
    }
  };
  const parents = new Set<Element>();
  for (const el of outer) {
    const top = root ?? el.ownerDocument.body;
    for (let node: Element | null = el; node && node !== top; node = node.parentElement) {
      if (node.parentElement) parents.add(node.parentElement);
    }
  }
  for (const parent of parents) settle(parent);
  const observer = new MutationObserver((records) => {
    const changed = new Set<Element>();
    for (const record of records) {
      for (const removed of Array.from(record.removedNodes)) release(removed);
      changed.add(record.target as Element);
    }
    for (const parent of changed) settle(parent);
  });
  for (const parent of parents) observer.observe(parent, { childList: true });
  return () => {
    observer.disconnect();
    for (const el of Array.from(made.keys())) release(el);
  };
}
