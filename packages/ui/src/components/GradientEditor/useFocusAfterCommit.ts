import { useEffect, useLayoutEffect, useReducer, useRef, type RefObject } from 'react';
import { tryParseColor, type GradStop } from '@weasel-js/paint';
import { deepEqual } from '@weasel-js/registry';
import { stopOrder } from './useStopSelection';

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

function sameColor(a: GradStop, b: GradStop): boolean {
  return a.color === b.color || (tryParseColor(a.color) !== null && deepEqual(tryParseColor(a.color), tryParseColor(b.color)));
}

/** Match exact stops first and pair the remaining stops by their order on the ramp. */
function correspondingStops(expected: readonly GradStop[], actual: readonly GradStop[]): number[] | null {
  if (expected.length !== actual.length) return null;
  const available = new Set(stopOrder(actual));
  const matches = expected.map((stop) => {
    const at = [...available].find((candidate) => deepEqual(stop, actual[candidate]));
    if (at === undefined) return -1;
    available.delete(at);
    return at;
  });
  const remainder = available.values();
  for (const index of stopOrder(expected)) {
    if (matches[index] < 0) matches[index] = remainder.next().value!;
  }
  let sharedColor = false;
  for (const [index, stop] of expected.entries()) {
    const applied = actual[matches[index]];
    if (sameColor(stop, applied)) sharedColor = true;
    else if (stop.offset !== applied.offset) return null;
  }
  return sharedColor ? matches : null;
}

export function useFocusAfterCommit(
  stops: readonly GradStop[],
  root: RefObject<HTMLElement | null>,
  land: (index: number, how: Landing) => void,
  controlled: number | undefined,
  reportedRef: RefObject<number | undefined>,
) {
  const pending = useRef<Pending | null>(null);
  const intent = useRef<Intent | null>(null);
  const [, settle] = useReducer((n: number) => n + 1, 0);
  const moved = (picked: number): void => {
    const want = pending.current;
    if (!want) return;
    if (want.removed === undefined || picked === want.removed) {
      pending.current = null;
      return;
    }
    want.index = picked > want.removed ? picked - 1 : picked;
    want.how = { focus: false, report: false };
  };
  const previous = useRef(controlled);
  useLayoutEffect(() => {
    const want = pending.current;
    if (controlled !== previous.current) {
      previous.current = controlled;
      const echo = controlled === reportedRef.current;
      reportedRef.current = undefined;
      if (want && !echo && controlled !== undefined) {
        if (stops.length === want.from.length) moved(controlled);
        else pending.current = null;
      }
    }
    if (want !== pending.current) return;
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
    moved,
  };
}
