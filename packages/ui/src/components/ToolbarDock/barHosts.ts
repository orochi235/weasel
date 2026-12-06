import { useEffect, useRef, useSyncExternalStore } from 'react';
import { DOCK_HOST } from './dockDrop';
import s from './ToolbarDock.module.css';

/** Each bar's host element, and the ref that puts it in whichever slot draws the bar. */
export interface BarHosts {
  /** Whether the hosts can be drawn into: false on the server, and in the render hydration matches it with. */
  live: boolean;
  /** The element bar `id` is portaled into, made on first ask. Asked only once `live`. */
  host: (id: string) => HTMLElement;
  /** A ref for the slot bar `id` sits in: it moves the bar's host there. The same function each time, per bar. */
  attach: (id: string) => (slot: HTMLElement | null) => void;
}

interface Entry {
  host: () => HTMLElement;
  attach: (slot: HTMLElement | null) => void;
}

const subscribeNever = () => () => {};

/**
 * Hosts for the dock's bars. Each bar is rendered once, into its host, and a move takes the host from one slot to
 * another with a DOM move, so React never remounts the bar and its state, an open menu or a draft, lives through it.
 * No host is made on the server: a host is made when its slot is attached, or when it is drawn into once `live`.
 */
export function useBarHosts(ids: readonly string[]): BarHosts {
  const live = useSyncExternalStore(subscribeNever, () => true, () => false);
  const entries = useRef(new Map<string, Entry>());
  const entry = (id: string): Entry => {
    let e = entries.current.get(id);
    if (!e) {
      let made: HTMLElement | null = null;
      const host = (): HTMLElement => {
        if (made) return made;
        made = document.createElement('div');
        made.className = s.host!;
        made.setAttribute(DOCK_HOST, id);
        return made;
      };
      let into: HTMLElement | null = null;
      // React detaches a ref before it attaches the next, and StrictMode detaches and reattaches a new slot's ref
      // after the commit. Any DOM move blurs the bar's focused handle, so the host leaves a slot only when no slot
      // has taken it by the next microtask, and never re-enters the slot it is already in.
      const attach = (slot: HTMLElement | null) => {
        const was = into;
        into = slot;
        if (slot) {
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
