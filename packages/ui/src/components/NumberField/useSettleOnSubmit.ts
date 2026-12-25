import { type RefObject, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { useLatest } from '@weasel-js/react';

/**
 * Calls `settle` when the form `input` belongs to submits, before that form's own submit handlers and before the
 * browser builds what it sends: so a submit sends what blur would commit, typed text and a commit not yet rendered
 * alike. The update `settle` makes, and any still pending from a handler that went before, render synchronously. A
 * capture listener on the input's root runs ahead of the form's listeners; the form is read at each submit, as `form`
 * can move it. Building a `FormData` alone submits nothing, so it settles nothing.
 */
export function useSettleOnSubmit(input: RefObject<HTMLInputElement | null>, settle: () => void): void {
  const latest = useLatest(settle);
  useEffect(() => {
    const el = input.current;
    if (el === null) return undefined;
    const root = el.getRootNode() as Document | ShadowRoot;
    const onSubmit = (e: Event) => {
      if (el.form === null || e.target !== el.form) return;
      flushSync(() => latest.current());
    };
    root.addEventListener('submit', onSubmit, true);
    return () => root.removeEventListener('submit', onSubmit, true);
  }, [input, latest]);
}
