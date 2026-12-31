import { useLatest } from '@weasel-js/react';
import type { NodeId, SelectionApi } from '@weasel-js/routing';
import { useCallback, useEffect, useRef } from 'react';
import { compositeKey } from '@weasel-js/registry';

/** Whether `selection` already shows `want`: a set, as the same ids in any order; one id, as its latest pick. */
function agrees(selection: readonly string[], want: string | null | readonly string[]): boolean {
  if (typeof want === 'string' || want === null) return (selection.at(-1) ?? null) === want;
  const ids = new Set(want);
  return selection.length === ids.size && selection.every((id) => ids.has(id));
}

const idsKey = (ids: readonly string[]): string => compositeKey(ids);

/** Keeps a canvas selection and a controlled `selected` prop in step: a prop
 *  change is pushed in, and every click reports what the selection holds after
 *  it — a re-click on the picked node included — as its latest pick and as
 *  every id it holds, in the order they were picked. `selected` is one id, a set
 *  of them, or null for none; one id agrees with a selection whose latest pick
 *  it is, so reporting a pick back does not drop the rest of a set. Wire the
 *  returned handler to `<SceneCanvas onClick>`. Given `subscribe` (the
 *  scene's), a change made any other way — a drag that picks the
 *  node it moves, a marquee, a key — is reported too, a microtask later, and a
 *  change pushed in from `selected` is not. A rejected prop is retried on scene edits. */
export function useMirroredSelection(
  selection: Pick<SelectionApi, 'get' | 'set'>,
  selected: string | null | readonly string[] | undefined,
  onSelect: ((id: string | null, ids: readonly string[]) => void) | undefined,
  subscribe?: (listener: () => void) => () => void,
): () => void {
  const want = selected ?? null;
  const key = want === null ? null : typeof want === 'string' ? compositeKey([true, want]) : compositeKey([false, ...want]);
  const retry = useRef<(() => void) | null>(null);
  const known = useRef<string | null>(null);
  useEffect(() => {
    const ids = (want === null ? [] : typeof want === 'string' ? [want] : [...new Set(want)]) as NodeId[];
    const push = () => {
      retry.current = null;
      if (!agrees(selection.get(), want)) selection.set(ids);
      const actual = selection.get();
      known.current = idsKey(actual);
      if (!agrees(actual, want)) retry.current = push;
    };
    push();
    return () => { retry.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- equivalent prop values have the same key
  }, [key, selection]);
  const onSelectRef = useLatest(onSelect);
  const report = useCallback(() => {
    retry.current = null;
    const ids = [...selection.get()] as string[];
    known.current = idsKey(ids);
    onSelectRef.current?.(ids.at(-1) ?? null, ids);
  }, [selection, onSelectRef]);
  useEffect(() => {
    if (subscribe === undefined) return;
    let live = true;
    const changed = () => known.current !== null && idsKey(selection.get()) !== known.current;
    const off = subscribe(() => {
      // Later, so a click's own report goes first and this one finds nothing new.
      if (changed()) queueMicrotask(() => { if (live && changed()) report(); });
      else retry.current?.();
    });
    return () => { live = false; off(); };
  }, [subscribe, selection, report]);
  return report;
}
