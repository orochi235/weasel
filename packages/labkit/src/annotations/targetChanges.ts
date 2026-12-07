import { useLatest } from '@weasel-js/core';
import { type RefObject, useCallback, useEffect, useReducer, useRef } from 'react';

/** Where a scroll inside `el` can be heard: `el` itself, capturing, and each open shadow root inside it, since a scroll
 *  event stops at the shadow root it started in. */
function scrollRootsOf(el: Element): EventTarget[] {
  const roots: EventTarget[] = [el];
  const visit = (root: Element | ShadowRoot): void => {
    for (const child of root.querySelectorAll('*')) {
      if (child.shadowRoot) {
        roots.push(child.shadowRoot);
        visit(child.shadowRoot);
      }
    }
  };
  if (el.shadowRoot) {
    roots.push(el.shadowRoot);
    visit(el.shadowRoot);
  }
  visit(el);
  return roots;
}

/**
 * Renders again when a target's element attaches, changes size or scrolls anything inside it, so `targets` is asked
 * again: a target whose content box is its element's own size, or whose `shown` follows a scroll offset, would
 * otherwise keep what it had at the trial's last render.
 *
 * `scope` is the element the instrument's body renders into. While a target's ref is empty, a change to the DOM under
 * it may be that ref attaching in a commit this component took no part in, a body's own state or a Suspense reveal.
 * `onChange` hears each change too, for readers of the targets outside this component.
 */
export function useTargetChanges(
  refs: readonly RefObject<HTMLElement | null>[],
  scope: Element | null,
  onChange?: () => void,
): void {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const onChangeNow = useLatest(onChange);
  const bump = useCallback(() => {
    rerender();
    onChangeNow.current?.();
  }, [onChangeNow]);
  useAttachWatch(refs, scope, bump);
  const sizes = useRef(new Map<Element, string>());
  const scrollRoots = useRef(new Map<Element, EventTarget[]>());
  const observer = useRef<ResizeObserver | null>(null);
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const seen = sizes.current;
    const listened = scrollRoots.current;
    const ro = new ResizeObserver((entries) => {
      let changed = false;
      for (const e of entries) {
        const size = `${e.contentRect.width}x${e.contentRect.height}`;
        if (seen.get(e.target) === size) continue;
        seen.set(e.target, size);
        changed = true;
      }
      if (changed) bump();
    });
    observer.current = ro;
    return () => {
      ro.disconnect();
      observer.current = null;
      for (const roots of listened.values()) {
        for (const r of roots) r.removeEventListener('scroll', bump, true);
      }
      listened.clear();
      seen.clear();
    };
  }, [bump]);
  // Every commit: a ref only attaches at a commit, and nothing tells this component which one.
  useEffect(() => {
    const ro = observer.current;
    if (!ro) return;
    const live = new Set(refs.map((r) => r.current).filter((el): el is HTMLElement => el !== null));
    for (const el of [...sizes.current.keys()]) {
      if (live.has(el as HTMLElement)) continue;
      ro.unobserve(el);
      for (const r of scrollRoots.current.get(el) ?? [])
        r.removeEventListener('scroll', bump, true);
      scrollRoots.current.delete(el);
      sizes.current.delete(el);
    }
    for (const el of live) {
      if (sizes.current.has(el)) continue;
      sizes.current.set(el, '');
      ro.observe(el); // eslint-disable-line weasel/effect-cleanup -- reconciled each commit; the loop above unobserves what left
      // `scroll` does not bubble; capturing on the target hears a scroller anywhere inside it.
      const roots = scrollRootsOf(el);
      for (const r of roots) r.addEventListener('scroll', bump, { capture: true, passive: true });
      scrollRoots.current.set(el, roots);
    }
  });
}

/** Calls `bump` when a DOM change under `scope` attaches one of `refs` that was empty, watching only while one is. */
function useAttachWatch(
  refs: readonly RefObject<HTMLElement | null>[],
  scope: Element | null,
  bump: () => void,
): void {
  const watching = useRef<{ observer: MutationObserver; scope: Element } | null>(null);
  const empty = useRef<RefObject<HTMLElement | null>[]>([]);
  useEffect(
    () => () => {
      watching.current?.observer.disconnect();
      watching.current = null;
    },
    [],
  );
  // Every commit, as the observing above: which refs are empty changes with no signal here.
  useEffect(() => {
    empty.current = refs.filter((r) => r.current === null);
    const want =
      empty.current.length > 0 && scope !== null && typeof MutationObserver !== 'undefined';
    if (watching.current && (!want || watching.current.scope !== scope)) {
      watching.current.observer.disconnect();
      watching.current = null;
    }
    if (!want || watching.current || !scope) return;
    const observer = new MutationObserver(() => {
      if (empty.current.some((r) => r.current !== null)) bump();
    });
    observer.observe(scope, { childList: true, subtree: true }); // eslint-disable-line weasel/effect-cleanup -- disconnected above once no ref waits, and on unmount
    watching.current = { observer, scope };
  });
}
