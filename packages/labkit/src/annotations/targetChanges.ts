import { useLatest } from '@weasel-js/core';
import { type RefObject, useCallback, useEffect, useReducer, useRef } from 'react';

/** Every open shadow root at or under `node`, nested ones included. */
function shadowRootsIn(node: Element | ShadowRoot): ShadowRoot[] {
  const found: ShadowRoot[] = [];
  const visit = (root: Element | ShadowRoot): void => {
    if (root instanceof Element && root.shadowRoot) {
      found.push(root.shadowRoot);
      visit(root.shadowRoot);
    }
    for (const child of root.querySelectorAll('*')) {
      if (child.shadowRoot) {
        found.push(child.shadowRoot);
        visit(child.shadowRoot);
      }
    }
  };
  visit(node);
  return found;
}

/** `node`'s parent in the composed tree, crossing from a shadow root to its host. */
function composedParent(node: Node): Node | null {
  if (node.parentNode && 'host' in node.parentNode) return (node.parentNode as ShadowRoot).host;
  return node.parentNode;
}

function composedContains(outer: Node, node: Node): boolean {
  for (let n: Node | null = node; n; n = composedParent(n)) if (n === outer) return true;
  return false;
}

/** What one ref was found holding, and whether that element was in the document then. */
interface Held {
  el: HTMLElement | null;
  connected: boolean;
}

/** The tracked state, reconciled against the DOM as it is now on every commit and on every DOM change under `scope`. */
interface Tracking {
  /** What each declared ref held when last reconciled. */
  held: Map<RefObject<HTMLElement | null>, Held>;
  /** Each live target element's last reported content size, `''` until the observer first reports it. */
  sizes: Map<Element, string>;
  /** Where a scroll inside each live target can be heard: the element, capturing, and every open shadow root inside
   *  it, since a scroll event stops at the shadow root it started in. */
  rootsOf: Map<Element, Set<EventTarget>>;
  /** Every root the one `scroll` listener is on: the union of `rootsOf`, so a root two targets share has one. */
  listened: Set<EventTarget>;
  /** What the mutation observer watches: `scope` and every open shadow root found under it or in a target. */
  watched: Set<Node>;
  watchedScope: Element | null;
}

/**
 * Renders again when a target's element attaches, detaches, changes size or scrolls anything inside it, so `targets`
 * is asked again: a target whose content box is its element's own size, or whose `shown` follows a scroll offset,
 * would otherwise keep what it had at the trial's last render.
 *
 * `scope` is the element the instrument's body renders into. A ref can attach or empty in a commit this component took
 * no part in (a body's own state, a Suspense reveal), and a scroller can mount inside a new shadow root at any time,
 * so while any target is declared one observer watches `scope` and the shadow roots under it. `onChange` hears each
 * change too, for readers of the targets outside this component.
 */
export function useTargetChanges(
  refs: readonly RefObject<HTMLElement | null>[],
  scope: Element | null,
  onChange?: () => void,
): void {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const onChangeNow = useLatest(onChange);
  const refsNow = useLatest(refs);
  const bump = useCallback(() => {
    rerender();
    onChangeNow.current?.();
  }, [onChangeNow]);
  const tracking = useRef<Tracking>({
    held: new Map(),
    sizes: new Map(),
    rootsOf: new Map(),
    listened: new Set(),
    watched: new Set(),
    watchedScope: null,
  });
  const resize = useRef<ResizeObserver | null>(null);
  const mutation = useRef<MutationObserver | null>(null);

  useEffect(() => {
    const t = tracking.current;
    if (typeof ResizeObserver !== 'undefined') {
      resize.current = new ResizeObserver((entries) => {
        let changed = false;
        for (const e of entries) {
          const size = `${e.contentRect.width}x${e.contentRect.height}`;
          if (t.sizes.get(e.target) === size) continue;
          t.sizes.set(e.target, size);
          changed = true;
        }
        if (changed) bump();
      });
    }
    if (typeof MutationObserver !== 'undefined') {
      mutation.current = new MutationObserver((records) => {
        for (const r of records) {
          for (const node of r.addedNodes) {
            if (node instanceof Element) adopt(t, node, bump, mutation.current);
          }
        }
        if (reconcile(t, refsNow.current, resize.current, bump, mutation.current)) bump();
      });
    }
    return () => {
      resize.current?.disconnect();
      resize.current = null;
      mutation.current?.disconnect();
      mutation.current = null;
      for (const r of t.listened) r.removeEventListener('scroll', bump, true);
      t.listened.clear();
      t.rootsOf.clear();
      t.sizes.clear();
      t.held.clear();
      t.watched.clear();
      t.watchedScope = null;
    };
  }, [bump, refsNow]);

  // Every commit: a ref only attaches at a commit, and nothing tells this component which one. The render that led
  // here already read every ref, so what changed needs no further render.
  useEffect(() => {
    const t = tracking.current;
    reconcile(t, refs, resize.current, bump, mutation.current);
    watch(t, refs.length > 0 ? scope : null, mutation.current);
  });
}

/** Brings the tracked elements, their resize observation and their scroll listeners up to the refs as they are now.
 *  Returns whether a ref holds another element than it did, or its element entered or left the document. */
function reconcile(
  t: Tracking,
  refs: readonly RefObject<HTMLElement | null>[],
  resize: ResizeObserver | null,
  bump: () => void,
  mutation: MutationObserver | null,
): boolean {
  let changed = false;
  const held = new Map<RefObject<HTMLElement | null>, Held>();
  for (const ref of refs) {
    const el = ref.current;
    const now = { el, connected: el?.isConnected ?? false };
    const was = t.held.get(ref);
    if (!was || was.el !== now.el || was.connected !== now.connected) changed = true;
    held.set(ref, now);
  }
  t.held = held;
  const live = new Set<HTMLElement>();
  for (const { el, connected } of held.values()) if (el && connected) live.add(el);
  for (const el of [...t.sizes.keys()]) {
    if (live.has(el as HTMLElement)) continue;
    resize?.unobserve(el);
    t.sizes.delete(el);
    t.rootsOf.delete(el);
  }
  for (const el of live) {
    if (!t.sizes.has(el)) {
      t.sizes.set(el, '');
      resize?.observe(el); // eslint-disable-line weasel/effect-cleanup -- reconciled each commit; the loop above unobserves what left
    }
    const roots = t.rootsOf.get(el);
    if (!roots) {
      const found = shadowRootsIn(el);
      t.rootsOf.set(el, new Set<EventTarget>([el, ...found]));
      observe(t, found, mutation);
    } else {
      // A shadow root whose host left the target hears nothing of it any more.
      for (const r of roots) {
        if (r instanceof ShadowRoot && !composedContains(el, r.host)) roots.delete(r);
      }
    }
  }
  const wanted = new Set<EventTarget>();
  for (const roots of t.rootsOf.values()) for (const r of roots) wanted.add(r);
  for (const r of t.listened) {
    if (!wanted.has(r)) r.removeEventListener('scroll', bump, true);
  }
  for (const r of wanted) {
    // `scroll` does not bubble; capturing on the target hears a scroller anywhere inside it.
    if (!t.listened.has(r)) r.addEventListener('scroll', bump, { capture: true, passive: true });
  }
  t.listened = wanted;
  return changed;
}

/** Takes in a subtree just added to the DOM: its shadow roots join the target holding it, and the watch. */
function adopt(
  t: Tracking,
  node: Element,
  bump: () => void,
  mutation: MutationObserver | null,
): void {
  const found = shadowRootsIn(node);
  if (found.length === 0) return;
  observe(t, found, mutation);
  for (const [el, roots] of t.rootsOf) {
    if (!composedContains(el, node)) continue;
    for (const r of found) {
      if (roots.has(r)) continue;
      roots.add(r);
      if (!t.listened.has(r)) {
        r.addEventListener('scroll', bump, { capture: true, passive: true });
        t.listened.add(r);
      }
    }
  }
}

/** Points the mutation observer at `scope` and the open shadow roots under it, or at nothing for a null `scope`. */
function watch(t: Tracking, scope: Element | null, mutation: MutationObserver | null): void {
  if (!mutation || t.watchedScope === scope) return;
  mutation.disconnect();
  t.watched.clear();
  t.watchedScope = scope;
  if (!scope) return;
  observe(t, [scope, ...shadowRootsIn(scope)], mutation);
  for (const roots of t.rootsOf.values()) {
    observe(
      t,
      [...roots].filter((r): r is ShadowRoot => r instanceof ShadowRoot),
      mutation,
    );
  }
}

function observe(t: Tracking, nodes: readonly Node[], mutation: MutationObserver | null): void {
  if (!mutation) return;
  for (const n of nodes) {
    if (t.watched.has(n)) continue;
    t.watched.add(n);
    mutation.observe(n, { childList: true, subtree: true }); // eslint-disable-line weasel/effect-cleanup -- disconnected when the scope changes, and on unmount
  }
}
