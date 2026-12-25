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
    // A list as long as the one the commit began from is not that commit yet: a caller applying commits one render
    // each shows a typed position, committed just before an added stop, before it shows the stop.
    if (!want || stops.length === want.from.length) return;
    pending.current = null;
    const index = correspondingStops(want.to, stops)?.[want.index];
    if (index !== undefined) land(index, want.how);
  });
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    // The root node as well as the document: focus moving within one shadow tree never leaves it.
    const targets = new Set<Document | ShadowRoot>([element.ownerDocument, element.getRootNode() as Document | ShadowRoot]);
    const moved = (event: Event): void => {
      if (!root.current?.contains(event.composedPath()[0] as Node)) pending.current = null;
    };
    for (const target of targets) target.addEventListener('focusin', moved);
    return () => { for (const target of targets) target.removeEventListener('focusin', moved); };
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
