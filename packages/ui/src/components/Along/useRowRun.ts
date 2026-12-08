import { useEffect, useLayoutEffect, useMemo, useState, type RefObject } from 'react';
import { createPart } from '@weasel-js/registry';
import type { TrackRun, TrackShape } from '@weasel-js/geom';
import { inlineDirection, type RovingDirection } from '../../useRovingTabIndex';
import { rowRun } from './rowRun';

/**
 * `root`'s computed `direction`, `'ltr'` until it has mounted. Read after every commit, before the paint, and again
 * whenever a `dir` attribute anywhere in the document changes, since an ancestor's can change with no commit here.
 */
export function useInlineDirection(root: RefObject<HTMLElement | null>): RovingDirection {
  const [direction, setDirection] = useState<RovingDirection>('ltr');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- an ancestor's `dir` can change with no prop here, so every commit rereads it
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- computed direction is only readable from a committed layout; an equal value bails
    if (root.current) setDirection(inlineDirection(root.current));
  });
  useEffect(() => {
    const el = root.current;
    if (el === null) return;
    return dirChangesIn(el.ownerDocument)(() => {
      if (root.current) setDirection(inlineDirection(root.current));
    });
  }, [root]);
  return direction;
}

/** One observer per document of every `dir` attribute in it, shared by every row: subscribe a listener, get its unsubscribe. */
const dirChangesIn = createPart((doc: Document): ((listener: () => void) => () => void) => {
  const listeners = new Set<() => void>();
  const View = doc.defaultView as (Window & typeof globalThis) | null;
  const watch = View?.MutationObserver ? new View.MutationObserver(() => { for (const l of [...listeners]) l(); }) : null;
  return (listener) => {
    if (listeners.size === 0) watch?.observe(doc.documentElement, { subtree: true, attributes: true, attributeFilter: ['dir'] });
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) watch?.disconnect();
    };
  };
});

/** {@link rowRun} for a row under `root`, in `root`'s computed `direction`. */
export function useRowRun(root: RefObject<HTMLElement | null>, shape: TrackShape): TrackRun {
  const direction = useInlineDirection(root);
  return useMemo(() => rowRun(shape, direction), [shape, direction]);
}
