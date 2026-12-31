import { createHolds, createPart } from '@weasel-js/registry';

type Tree = Element | Document | ShadowRoot;
type Attach = (element: Element) => (() => void) | undefined;

function within(node: Node, root: Tree): boolean {
  for (let at = node; ; ) {
    if (root.contains(at)) return true;
    const tree = at.getRootNode();
    // A detached link is its own root, and its `host` is its URL's.
    if (tree.nodeType !== 11 || !('host' in tree)) return false;
    at = (tree as ShadowRoot).host;
  }
}

type ShadowHook = (host: Element) => void;
const hooksOf = createPart((_prototype: Element) => createHolds<ShadowHook>());

/** Prototypes whose `attachShadow` tells their hooks, each patched while any watcher holds it. */
const patched = createHolds((prototype: Element) => {
  const original = prototype.attachShadow;
  const hooks = hooksOf(prototype);
  // A patch another script wrapped cannot be taken off, so it goes quiet instead.
  let live = true;
  function attachShadow(this: Element, options: ShadowRootInit): ShadowRoot {
    const shadow = original.call(this, options);
    if (live && shadow.mode === 'open') for (const notify of hooks.keys()) notify(this);
    return shadow;
  }
  prototype.attachShadow = attachShadow;
  return () => {
    live = false;
    if (prototype.attachShadow === attachShadow) prototype.attachShadow = original;
  };
});

function watchAttachments(doc: Document, hook: ShadowHook): () => void {
  const prototype = doc.defaultView?.Element.prototype;
  if (!prototype) return () => {};
  const unhook = hooksOf(prototype).hold(hook);
  const unpatch = patched.hold(prototype);
  return () => {
    unhook();
    unpatch();
  };
}

/** Watches a root and its open shadow trees for entering and leaving elements. */
export function watchOpenTree(
  root: Element | Document,
  attach?: Attach,
  attachShadow?: (shadow: ShadowRoot) => () => void,
): () => void {
  const discoveryEvents = ['pointerover', 'wheel', 'pointerdown', 'touchstart', 'keydown'];
  const capture = { capture: true, passive: true } as const;
  const elements = new Map<Element, () => void>();
  const shadows = new Map<ShadowRoot, () => void>();
  const visitShadow = (el: Element) => {
    const shadow = el.shadowRoot;
    if (!shadow || shadows.has(shadow)) return;
    const stop = observe(shadow);
    const detach = attachShadow?.(shadow);
    shadows.set(shadow, () => {
      stop();
      detach?.();
    });
    scan(shadow);
  };
  const visit = (el: Element) => {
    if (!elements.has(el)) {
      const detach = attach?.(el);
      if (detach) elements.set(el, detach);
    }
    visitShadow(el);
  };
  const scan = (tree: Tree) => {
    if (tree.nodeType === 1) visit(tree as Element);
    for (const el of tree.querySelectorAll('*')) visit(el);
  };
  const prune = <T extends Node>(entries: Map<T, () => void>) => {
    for (const [node, detach] of entries) {
      if (within(node, root)) continue;
      entries.delete(node);
      detach();
    }
  };
  const update = (records: MutationRecord[]) => {
    for (const { target, addedNodes } of records) {
      if (target.nodeType === 1 && within(target, root)) visitShadow(target as Element);
      for (const node of addedNodes)
        if (node.nodeType === 1 && within(node, root)) scan(node as Element);
    }
    if (records.some((record) => record.removedNodes.length > 0)) {
      prune(elements);
      prune(shadows);
    }
  };
  const observe = (tree: Tree) => {
    const doc = tree.ownerDocument ?? (tree as Document);
    const Observer = doc.defaultView?.MutationObserver ?? globalThis.MutationObserver;
    if (!Observer) return () => {};
    const observer = new Observer(update);
    observer.observe(tree, { childList: true, subtree: true });
    return () => observer.disconnect();
  };
  const discover = (e: Event) => {
    for (const node of e.composedPath()) {
      if ((node as Node).nodeType === 1 && within(node as Element, root))
        visitShadow(node as Element);
      if (node === root) break;
    }
  };
  const stopAttachments = watchAttachments(root.ownerDocument ?? (root as Document), (host) => {
    if (within(host, root)) visitShadow(host);
  });
  const stop = observe(root);
  scan(root);
  for (const event of discoveryEvents) root.addEventListener(event, discover, capture);
  return () => {
    for (const event of discoveryEvents) root.removeEventListener(event, discover, capture);
    stopAttachments();
    stop();
    for (const detach of elements.values()) detach();
    for (const detach of shadows.values()) detach();
    elements.clear();
    shadows.clear();
  };
}
