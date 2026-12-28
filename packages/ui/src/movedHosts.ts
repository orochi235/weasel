import { useEffect, useRef, useSyncExternalStore } from 'react';

/** Each item's host element, and the ref that puts it in whichever slot draws the item. */
export interface MovedHosts {
  /** Whether the hosts can be drawn into: false on the server, and in the render hydration matches it with. */
  live: boolean;
  /** The element item `id` is portaled into, made on first ask. Asked only once `live`. */
  host: (id: string) => HTMLElement;
  /** A ref for the slot item `id` sits in: it moves the item's host there. The same function each time, per item. */
  attach: (id: string) => (slot: Element | null) => void;
}

interface Entry {
  host: () => HTMLElement;
  attach: (slot: Element | null) => void;
}

const subscribeNever = () => () => {};

/**
 * Hosts for items that move between places a component draws, `ids` naming those it holds. Each item is rendered
 * once, portaled into its host, and a move takes the host from one slot to another with a DOM move, so React never
 * remounts the item and its state, an open menu or a draft, lives through it. Render the portals after the slots, so
 * an item's own effects run once its slot has taken it in. No host is made on the server: a host is made when its slot
 * is attached, or when it is drawn into once `live`, and `dress` then sets its class and marks. It joins the document
 * of the slot it is put in.
 */
export function useMovedHosts(ids: readonly string[], dress: (host: HTMLElement, id: string) => void): MovedHosts {
  const live = useSyncExternalStore(subscribeNever, () => true, () => false);
  const entries = useRef(new Map<string, Entry>());
  const drawnIn = useRef<Document | null>(null);
  const entry = (id: string): Entry => {
    let e = entries.current.get(id);
    if (!e) {
      let made: HTMLElement | null = null;
      const host = (): HTMLElement => {
        if (made) return made;
        made = (drawnIn.current ?? document).createElement('div');
        dress(made, id);
        return made;
      };
      let into: Element | null = null;
      // React detaches a ref before it attaches the next, and StrictMode detaches and reattaches a new slot's ref
      // after the commit. Any DOM move blurs what is focused in the host, so the host leaves a slot only when no slot
      // has taken it by the next microtask, and never re-enters the slot it is already in.
      const attach = (slot: Element | null) => {
        const was = into;
        into = slot;
        if (slot) {
          drawnIn.current = slot.ownerDocument;
          const h = host();
          if (h.parentNode !== slot) slot.appendChild(h);
          return;
        }
        queueMicrotask(() => {
          if (into === null && was && made?.parentNode === was) was.removeChild(made);
        });
      };
      e = { host, attach };
      entries.current.set(id, e);
    }
    return e;
  };
  useEffect(() => {
    for (const id of entries.current.keys()) if (!ids.includes(id)) entries.current.delete(id);
  });
  return { live, host: (id) => entry(id).host(), attach: (id) => entry(id).attach };
}
