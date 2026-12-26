import { createHolds, createPart } from '@weasel-js/registry';

type Root = Document | ShadowRoot;

export function rootsOf(el: Element): Root[] {
  const roots: Root[] = [];
  let node: Node = el;
  while (true) {
    const root = node.getRootNode();
    if (root.nodeType === 9) roots.push(root as Document);
    if (root.nodeType !== 11 || !('host' in root)) return roots;
    roots.push(root as ShadowRoot);
    node = (root as ShadowRoot).host;
  }
}

/** The element `el` is laid out inside: the slot it is assigned to, else its parent, else its shadow root's host. */
export const laidOutIn = (el: Element): Element | null =>
  el.assignedSlot ?? el.parentElement ?? (el.parentNode as Partial<ShadowRoot> | null)?.host ?? null;

/** Every document and shadow root along the chain that lays `el` out: where a scroll that moves it can be heard. */
export function layoutRootsOf(el: Element): Set<Root> {
  const roots = new Set<Root>();
  for (let at: Element | null = el; at;) {
    const next = laidOutIn(at);
    if (next === null || next !== at.parentElement) {
      const root = at.getRootNode();
      if (root.nodeType === 9 || (root.nodeType === 11 && 'host' in root)) roots.add(root as Root);
    }
    at = next;
  }
  return roots;
}

const changesOf = createPart((root: Root) => {
  const doc = root.nodeType === 9 ? root as Document : root.ownerDocument;
  const Observer = doc?.defaultView?.MutationObserver ?? globalThis.MutationObserver;
  const observer = Observer && new Observer(() => {
    for (const check of [...checks.keys()]) check();
  });
  const checks = createHolds<() => void>(() => {
    if (checks.size === 1) observer?.observe(root, { childList: true, subtree: true });
    return () => {
      if (checks.size === 0) observer?.disconnect();
    };
  });
  return checks;
});

export function watchRoots(roots: readonly Root[], check: () => void): () => void {
  const stops = roots.map((root) => changesOf(root).hold(check));
  return () => { for (const stop of stops) stop(); };
}

/** Follows a ref on owner commits and mutations in its known roots. */
export function trackElement<E extends Element>(
  current: () => E | null,
  changed: (el: E | null) => void,
): { sync(): void; stop(): void } {
  let el: E | null | undefined;
  let doc: Document | null = null;
  /** The roots the element is in: none while it sits in a detached subtree. */
  let placed: Root[] = [];
  /** The roots watched: those it is in, and its document, which sees it come back from a detached subtree. */
  let roots: Root[] = [];
  let unwatch: (() => void) | undefined;
  let live = true;
  const same = (a: readonly Root[], b: readonly Root[]): boolean =>
    a.length === b.length && a.every((root, i) => root === b.at(i));
  const sync = () => {
    if (!live) return;
    const next = current();
    const nextDoc = next?.ownerDocument ?? (typeof document === 'undefined' ? null : document);
    const nextPlaced = next ? rootsOf(next) : [];
    const nextRoots = nextDoc && !nextPlaced.includes(nextDoc) ? [...nextPlaced, nextDoc] : nextPlaced;
    const sameRoots = same(roots, nextRoots);
    // Moving between a detached subtree and the document watches the same roots, but is still a change of placement.
    if (el === next && doc === nextDoc && sameRoots && same(placed, nextPlaced)) return;
    el = next;
    doc = nextDoc;
    placed = nextPlaced;
    if (!sameRoots) {
      unwatch?.();
      roots = nextRoots;
      unwatch = watchRoots(roots, sync);
    }
    changed(next);
  };
  return { sync, stop: () => { live = false; unwatch?.(); } };
}
