import { useLayoutEffect, useRef, type FocusEvent, type RefObject } from 'react';

/** What {@link useRingFocus} hands a ring group: what to call as a swatch takes focus, and as focus leaves the group. */
export interface RingFocus {
  focused: (key: string, el: HTMLElement) => void;
  blurred: (e: FocusEvent<HTMLElement>) => void;
}

/**
 * Focus kept on a swatch that moves to another ring. Each ring is its own subtree, so a swatch moved across rings, as
 * applying a recent color moves it to the head of the row, is a new button and the focused one is gone; after such a
 * render, with focus left nowhere, the swatch with the same key takes it back. `swatches` lists the group's swatch
 * buttons in the order of `keys`; while they are not `reachable`, none takes focus.
 */
export function useRingFocus(swatches: () => HTMLElement[], keys: readonly string[], reachable: boolean): RingFocus {
  const held = useRef<{ key: string; el: HTMLElement } | null>(null);
  useLayoutEffect(() => {
    const h = held.current;
    if (h === null || h.el.isConnected) return;
    held.current = null;
    if (!reachable) return;
    const active = h.el.ownerDocument.activeElement;
    if (active !== null && active !== h.el.ownerDocument.body) return;
    const i = keys.indexOf(h.key);
    if (i >= 0) swatches()[i]?.focus();
  });
  return {
    focused: (key, el) => {
      held.current = { key, el };
    },
    blurred: (e) => {
      const to = e.relatedTarget as Node | null;
      if (e.currentTarget.contains(to)) return;
      const h = held.current;
      if (to !== null) held.current = null;
      // Focus gone nowhere: let go once it is clear the swatch was not removed, which the render handles.
      else if (h !== null) setTimeout(() => {
        if (held.current === h && h.el.isConnected) held.current = null;
      });
    },
  };
}

/**
 * The focused swatch of the ring at `root` kept in view as it moves along the ring, as applying a recent color moves it
 * to the head of the row: it keeps its button and its focus, so no focus event scrolls the ring to it.
 */
export function useFocusInView(root: RefObject<HTMLElement | null>, reveal: (target: Node) => void): void {
  const last = useRef<{ el: Element; at: string | null } | null>(null);
  useLayoutEffect(() => {
    const el = root.current?.ownerDocument.activeElement ?? null;
    if (el === null || el.parentElement !== root.current) {
      last.current = null;
      return;
    }
    const at = el.getAttribute('data-ring-item');
    const moved = last.current?.el === el && last.current.at !== at;
    last.current = { el, at };
    if (moved) reveal(el);
  });
}
