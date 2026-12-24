import { useEffect, useLayoutEffect, useReducer, useRef, type RefObject } from 'react';
import type { GradStop } from '@weasel-js/paint';
import { deepEqual } from '@weasel-js/registry';

interface Landing {
  focus: boolean;
  report: boolean;
}

interface Intent {
  from: readonly GradStop[];
  index: number;
  removed?: number;
  how: Landing;
}

interface Pending extends Intent {
  to: readonly GradStop[];
}

/** Match exact stops first, then match normalized stops by color or offset. */
function correspondingStops(expected: readonly GradStop[], actual: readonly GradStop[]): number[] | null {
  if (expected.length !== actual.length) return null;
  const matches = expected.map(() => -1);
  const available = new Set(actual.keys());
  for (const same of [
    (a: GradStop, b: GradStop) => deepEqual(a, b),
    (a: GradStop, b: GradStop) => a.color === b.color,
    (a: GradStop, b: GradStop) => a.offset === b.offset,
  ]) {
    expected.forEach((stop, index) => {
      if (matches[index] >= 0) return;
      const at = [...available].find((candidate) => same(stop, actual[candidate]));
      if (at === undefined) return;
      matches[index] = at;
      available.delete(at);
    });
  }
  if (!expected.some((stop, i) => matches[i] >= 0 && actual[matches[i]].color === stop.color)) return null;
  return available.size === 0 ? matches : null;
}

export function useFocusAfterCommit(
  stops: readonly GradStop[],
  root: RefObject<HTMLElement | null>,
  land: (index: number, how: Landing) => void,
) {
  const pending = useRef<Pending | null>(null);
  const intent = useRef<Intent | null>(null);
  const [, settle] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    const want = pending.current;
    if (!want || deepEqual(stops, want.from)) return;
    pending.current = null;
    const index = correspondingStops(want.to, stops)?.[want.index];
    if (index !== undefined) land(index, want.how);
  });
  useEffect(() => {
    const doc = root.current?.ownerDocument;
    if (!doc) return;
    const moved = (event: FocusEvent): void => {
      if (!root.current?.contains(event.composedPath()[0] as Node)) pending.current = null;
    };
    doc.addEventListener('focusin', moved);
    return () => doc.removeEventListener('focusin', moved);
  }, [root]);
  return {
    during: (want: Intent, commit: () => void) => {
      const previous = intent.current;
      intent.current = want;
      try { commit(); } finally { intent.current = previous; }
    },
    committed: (to: readonly GradStop[]) => {
      const want = intent.current;
      if (!want || to.length !== want.from.length + (want.removed === undefined ? 1 : -1)) return;
      intent.current = null;
      pending.current = { ...want, to };
      settle();
    },
    moved: (picked: number) => {
      const want = pending.current;
      if (!want) return;
      if (want.removed === undefined || picked === want.removed) {
        pending.current = null;
        return;
      }
      want.index = picked > want.removed ? picked - 1 : picked;
      want.how = { focus: false, report: false };
    },
  };
}
