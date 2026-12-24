import { useLayoutEffect, useRef } from 'react';
import { sameList, useLatest, watchResize } from '@weasel-js/react';

/** Elements watched for a resize, by position: null for one not there. */
export type WatchedElements = readonly (Element | null)[];

/** Options for {@link useResizeWatch}. */
export interface ResizeWatchOptions {
  /** Calls `onResize` as well when a watch starts, ahead of the first paint. */
  atStart?: boolean;
  /** Starts the watch again when it changes. */
  key?: unknown;
}

/** Calls `onResize` whenever the border box of one of the elements `elements` names resizes, and watches the new ones
 *  whenever a commit changes which those are. */
export function useResizeWatch(elements: () => WatchedElements, onResize: (els: WatchedElements) => void, { atStart = false, key }: ResizeWatchOptions = {}): void {
  const latest = useLatest(onResize);
  const watched = useRef<{ els: WatchedElements; key: unknown; stop: () => void } | null>(null);
  // Every commit: a keyed child can be swapped for another without changing how many there are.
  useLayoutEffect(() => {
    const els = elements();
    const was = watched.current;
    if (was && Object.is(was.key, key) && sameList(was.els, els)) return;
    was?.stop();
    if (atStart) latest.current(els);
    // The border box, which every caller measures: a border alone changing leaves the content box as it was.
    // eslint-disable-next-line weasel/effect-cleanup -- reconciled each commit; the effect below stops it on unmount
    watched.current = { els, key, stop: watchResize(els, () => latest.current(els), { box: 'border-box' }) };
  });
  useLayoutEffect(() => () => {
    watched.current?.stop();
    watched.current = null;
  }, []);
}
