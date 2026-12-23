import { useCallback, useMemo, useRef, useState } from 'react';
import { createEmitter } from '@weasel-js/registry';
import { sameGuide } from './sameGuide';
import type { Guide } from './types';

/** `list` with `guide` in it: over the one with its id, else at `index` or the end. `list` itself when it already
 *  holds an equal one. */
function withGuide(list: readonly Guide[], guide: Guide, index = list.length): readonly Guide[] {
  const held = list.findIndex((g) => g.id === guide.id);
  if (held !== -1 && sameGuide(list[held]!, guide)) return list;
  const next = list.slice();
  if (held === -1) next.splice(Math.max(0, index), 0, guide);
  else next[held] = guide;
  return next;
}

/** Return shape for `useGuides`. */
export interface UseGuidesReturn {
  /** Live list (state). Re-renders when guides change. */
  guides: readonly Guide[];
  /** Stable getter; reads the latest list without forcing a re-render, a
   *  change included as soon as it is made. Pass to `guideSnapSource` and
   *  `createGuidesLayer`. */
  getGuides: () => readonly Guide[];
  /** Add a guide, at `index` when given, else at the end. If a guide with the
   *  same id already exists it is replaced where it stands; one equal to it
   *  changes nothing. */
  addGuide: (guide: Guide, index?: number) => void;
  /** Remove a guide by id. No-op when missing. */
  removeGuide: (id: string) => void;
  /** Drop all guides. */
  clearGuides: () => void;
  /** Hear each change to the list, once `getGuides` returns it: pass to
   *  `createGuidesLayer` so the canvas repaints when a guide comes or goes. */
  subscribe: (listener: () => void) => () => void;
}

/**
 * In-memory guide storage. Holds a list of horizontal/vertical world-space
 * lines that callers can pass to `guideSnapSource` (snap source) and
 * `createGuidesLayer` (render layer).
 *
 * `initial` is added guide by guide, so of two with one id the later stands, in the first's place.
 *
 * It keeps no history of its own and persists nothing: `createAddGuideOp`,
 * `createReplaceGuideOp`, and `createRemoveGuideOp` make a change an undo step on a canvas's history.
 */
export function useGuides(initial: readonly Guide[] = []): UseGuidesReturn {
  const [guides, setGuides] = useState<readonly Guide[]>(() => initial.reduce<readonly Guide[]>((list, g) => withGuide(list, g), []));
  // The list as last written, ahead of the render that shows it: an op in a batch reads what the one before it wrote.
  const ref = useRef(guides);
  const changed = useMemo(() => createEmitter(), []);
  const write = useCallback((next: readonly Guide[]) => {
    if (next === ref.current) return;
    ref.current = next;
    setGuides(next);
    changed.emit();
  }, [changed]);

  const getGuides = useCallback(() => ref.current, []);
  const subscribe = useCallback((listener: () => void) => changed.subscribe(listener), [changed]);

  const addGuide = useCallback((guide: Guide, index?: number) => write(withGuide(ref.current, guide, index)), [write]);

  const removeGuide = useCallback((id: string) => {
    const idx = ref.current.findIndex((g) => g.id === id);
    if (idx === -1) return;
    const next = ref.current.slice();
    next.splice(idx, 1);
    write(next);
  }, [write]);

  const clearGuides = useCallback(() => {
    if (ref.current.length > 0) write([]);
  }, [write]);

  return { guides, getGuides, addGuide, removeGuide, clearGuides, subscribe };
}
