import { useCallback, useRef, useState } from 'react';
import type { TextEditEnd, UseTextEditOptions } from '../textEditTypes';

/**
 * The id of the node being edited, and the setter that reports each change:
 * `onEnd` for the edit it closes, with how it closed, then `onStart` for the one it opens. The
 * report is made from the call, so nothing following the edit ever renders
 * with the two out of step. `session` counts the transitions, so one ended
 * and reopened on the same node before a render still reads as a new edit,
 * and `live` and `liveSession` are the id and session as of the last call,
 * ahead of the render.
 */
export function useEditingId(
  opts: { readonly current: Pick<UseTextEditOptions, 'onStart' | 'onEnd'> },
): [string | null, (id: string | null, how?: TextEditEnd) => void, { readonly current: string | null }, number, { readonly current: number }] {
  const [state, setState] = useState<{ id: string | null; session: number }>({ id: null, session: 0 });
  const live = useRef<string | null>(null);
  const liveSession = useRef(0);
  const setEditingId = useCallback((id: string | null, how: TextEditEnd = 'commit') => {
    const prev = live.current;
    if (prev === id) return;
    live.current = id;
    const session = ++liveSession.current;
    setState({ id, session });
    if (prev !== null) opts.current.onEnd?.(prev, how);
    if (id !== null && liveSession.current === session) opts.current.onStart?.(id);
  }, [opts]);
  return [state.id, setEditingId, live, state.session, liveSession];
}
