import { useRef, useState } from 'react';

/** A chart's trace: the key traced, and the setters a tile's hover and focus each call. */
export interface Trace {
  traced: string | null;
  hover: (key: string | null) => void;
  focus: (key: string | null) => void;
}

/** The traced key: `traced` when the caller controls it, the chart's own otherwise. A hovered tile traces over a
 *  focused one, and a hover ending falls back to the focused tile's key; `onTrace` hears every change either way. */
export function useTrace(traced: string | null | undefined, onTrace: ((key: string | null) => void) | undefined): Trace {
  const [own, setOwn] = useState<string | null>(null);
  const held = useRef({ hover: null as string | null, focus: null as string | null });
  const controlled = traced !== undefined;
  const set = (by: 'hover' | 'focus', key: string | null): void => {
    held.current[by] = key;
    const next = held.current.hover ?? held.current.focus;
    if (!controlled) setOwn(next);
    onTrace?.(next);
  };
  return { traced: controlled ? traced : own, hover: (key) => set('hover', key), focus: (key) => set('focus', key) };
}
