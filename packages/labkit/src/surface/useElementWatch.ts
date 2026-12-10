import { watchElementMove } from '@weasel-js/react';
import { useCallback, useEffect, useRef } from 'react';
import { observeLater } from './observeLater';

interface Watched {
  el: HTMLElement;
  moves: boolean;
  observed: boolean;
  unwatchMove?: () => void;
}

/** One element's observation, shared by every key watching it. */
interface Observation {
  keys: number;
  unobserve: () => void;
}

/**
 * Calls `onChange` when a watched element resizes, and when one watched for
 * moves also moves with nothing resizing, such as when a sibling beside it
 * settles. `watch(key, null)` stops watching that key; an element watched under
 * several keys stays observed until the last of them stops.
 */
export function useElementWatch(onChange: () => void): {
  watch: (key: string, el: HTMLElement | null, opts?: { moves?: boolean }) => void;
} {
  const watched = useRef(new Map<string, Watched>());
  const observations = useRef(new Map<HTMLElement, Observation>());
  const observer = useRef<ResizeObserver | null>(null);

  const start = useCallback(
    (w: Watched) => {
      if (!observer.current) return;
      const held = observations.current.get(w.el);
      if (held) held.keys += 1;
      else {
        const unobserve = observeLater(observer.current, w.el);
        observations.current.set(w.el, { keys: 1, unobserve });
      }
      w.observed = true;
      if (w.moves) w.unwatchMove = watchElementMove(w.el, onChange);
    },
    [onChange],
  );
  const stop = useCallback((w: Watched) => {
    const held = w.observed ? observations.current.get(w.el) : undefined;
    w.observed = false;
    if (held && --held.keys === 0) {
      held.unobserve();
      observations.current.delete(w.el);
    }
    w.unwatchMove?.();
    w.unwatchMove = undefined;
  }, []);

  const watch = useCallback(
    (key: string, el: HTMLElement | null, opts?: { moves?: boolean }) => {
      const known = watched.current.get(key);
      if (known?.el === el) return;
      if (known) stop(known);
      watched.current.delete(key);
      if (!el) return;
      const w: Watched = { el, moves: opts?.moves ?? false, observed: false };
      watched.current.set(key, w);
      start(w);
    },
    [start, stop],
  );

  useEffect(() => {
    const all = watched.current;
    observer.current = new ResizeObserver(onChange);
    for (const w of all.values()) start(w);
    return () => {
      for (const w of all.values()) stop(w);
      observer.current?.disconnect();
      observer.current = null;
    };
  }, [onChange, start, stop]);

  return { watch };
}
