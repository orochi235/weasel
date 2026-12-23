import { useLayoutEffect, useRef } from 'react';
import { sameList, useLatest, watchResize } from '@weasel-js/react';

/** Calls `onResize` whenever one of the elements `elements` names resizes, and watches the new ones whenever a commit
 *  changes which those are. */
export function useResizeWatch(elements: () => readonly Element[], onResize: () => void): void {
  const latest = useLatest(onResize);
  const watched = useRef<{ els: readonly Element[]; stop: () => void } | null>(null);
  // Every commit: a keyed child can be swapped for another without changing how many there are.
  useLayoutEffect(() => {
    const els = elements();
    if (watched.current && sameList(watched.current.els, els)) return;
    watched.current?.stop();
    // eslint-disable-next-line weasel/effect-cleanup -- reconciled each commit; the effect below stops it on unmount
    watched.current = { els, stop: watchResize(els, () => latest.current()) };
  });
  useLayoutEffect(() => () => {
    watched.current?.stop();
    watched.current = null;
  }, []);
}
