import { type RefObject, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useLatest } from '@weasel-js/react';

function submitTarget(el: HTMLInputElement): EventTarget {
  const root = el.getRootNode();
  return root.nodeType === 11 && 'host' in root
    ? root
    : el.ownerDocument.defaultView ?? el.ownerDocument;
}

/**
 * Settles the field synchronously before the form's submit handlers and serialization. A React root mounted
 * directly in a shadow root can register its delegated capture handler before this one.
 */
export function useSettleOnSubmit(input: RefObject<HTMLInputElement | null>, settle: () => void): void {
  const latest = useLatest(settle);
  const refresh = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const el = input.current;
    if (el === null) return undefined;
    const onSubmit = (e: Event) => {
      const form = el.form;
      if (form === null || e.target !== form) return;
      flushSync(() => latest.current());
      const submitter = (e as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null;
      if (form.noValidate || submitter?.formNoValidate || !el.willValidate || el.validity.valid) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      el.reportValidity();
    };
    let target: EventTarget | undefined;
    const follow = () => {
      const next = submitTarget(el);
      if (next === target) return;
      target?.removeEventListener('submit', onSubmit, true);
      target = next;
      target.addEventListener('submit', onSubmit, true);
    };
    refresh.current = follow;
    follow();
    el.addEventListener('focus', follow);
    el.addEventListener('input', follow);
    return () => {
      refresh.current = null;
      target?.removeEventListener('submit', onSubmit, true);
      el.removeEventListener('focus', follow);
      el.removeEventListener('input', follow);
    };
  }, [input, latest]);
  useLayoutEffect(() => refresh.current?.());
}
