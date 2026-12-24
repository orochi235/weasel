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
  let roots: Root[] = [];
  let unwatch: (() => void) | undefined;
  let live = true;
  const sync = () => {
    if (!live) return;
    const next = current();
    const nextDoc = next?.ownerDocument ?? (typeof document === 'undefined' ? null : document);
    const nextRoots = next ? rootsOf(next) : [];
    if (nextDoc && !nextRoots.includes(nextDoc)) nextRoots.push(nextDoc);
    const sameRoots = roots.length === nextRoots.length && roots.every((root, i) => root === nextRoots.at(i));
    if (el === next && doc === nextDoc && sameRoots) return;
    el = next;
    doc = nextDoc;
    if (!sameRoots) {
      unwatch?.();
      roots = nextRoots;
      unwatch = watchRoots(roots, sync);
    }
    changed(next);
  };
  return { sync, stop: () => { live = false; unwatch?.(); } };
}
