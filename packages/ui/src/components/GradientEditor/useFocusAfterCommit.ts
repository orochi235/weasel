import { useLayoutEffect, useReducer, useRef } from 'react';
import type { GradStop } from '@weasel-js/paint';
import { useLatest } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';

/** How a settled request lands: whether the handle takes focus, and whether the selection is reported even unmoved. */
export interface Landing {
  focus: boolean;
  report: boolean;
}

interface Pending {
  index: number;
  count: number;
  how: Landing;
  /** The list shown when the edit committed, and the list it committed. */
  commit: { from: readonly GradStop[]; to: readonly GradStop[]; waited: boolean } | null;
}

/**
 * A handle to select, and maybe focus, once an edit's commit renders, if the commit left the list at the length the
 * edit expects. A caller that applies the commit later is waited for while the list stays as it was; once it changes,
 * a list the caller applied at once lands at the expected length, and a later one only as the very list committed. A
 * caller that declines the edit leaves nothing armed to fire on some later list of that length.
 */
export function useFocusAfterCommit(stops: readonly GradStop[], land: (index: number, how: Landing) => void): {
  /** Arms a selection of `index` for when the list is `count` long. */
  request: (index: number, count: number, how: Landing) => void;
  /** Called with the edit's commit and the list it commits: the next change of the list settles the request. */
  committing: (to: readonly GradStop[]) => void;
  drop: () => void;
} {
  const pending = useRef<Pending | null>(null);
  const shown = useLatest(stops);
  const [, settle] = useReducer((n: number) => n + 1, 0);
  // Before paint, so a selection the commit shifts lands in the frame that shows the new list.
  useLayoutEffect(() => {
    const want = pending.current;
    const commit = want?.commit;
    if (!want || !commit) return;
    if (stops === commit.from) {
      commit.waited = true;
      return;
    }
    pending.current = null;
    const arrived = commit.waited ? deepEqual(stops, commit.to) : stops.length === want.count;
    if (arrived) land(want.index, want.how);
  });
  return {
    request: (index, count, how) => { pending.current = { index, count, how, commit: null }; },
    committing: (to) => {
      if (!pending.current) return;
      pending.current.commit = { from: shown.current, to, waited: false };
      settle();
    },
    drop: () => { pending.current = null; },
  };
}
