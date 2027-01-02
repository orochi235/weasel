import { type RefObject, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useLatest } from '@weasel-js/react';
import { afterDispatch } from '../Checkbox/toggleFormReset';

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
export function useSettleOnSubmit(input: RefObject<HTMLInputElement | null>, settle: () => void, reset?: () => void): void {
  const latest = useLatest({ settle, reset });
  const refresh = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    const el = input.current;
    if (el === null) return undefined;
    const onSubmit = (e: Event) => {
      const form = el.form;
      if (form === null || e.target !== form) return;
      flushSync(() => latest.current.settle());
      const submitter = (e as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null;
      if (form.noValidate || submitter?.formNoValidate || !el.willValidate || el.validity.valid) return;
      e.preventDefault();
      e.stopPropagation();
      el.reportValidity();
    };
    let pending: ReturnType<typeof afterDispatch> | undefined;
    const onReset = (e: Event) => {
      if (!latest.current.reset || e.target !== el.form) return;
      clearTimeout(pending);
      pending = afterDispatch(() => {
        if (!e.defaultPrevented && el.isConnected && e.target === el.form) flushSync(() => latest.current.reset?.());
      });
    };
    let target: EventTarget | undefined;
    const follow = () => {
      const next = submitTarget(el);
      if (next === target) return;
      target?.removeEventListener('submit', onSubmit, true);
      target?.removeEventListener('reset', onReset, true);
      target = next;
      target.addEventListener('submit', onSubmit, true);
      target.addEventListener('reset', onReset, true);
    };
    refresh.current = follow;
    follow();
    el.addEventListener('focus', follow);
    el.addEventListener('input', follow);
    return () => {
      refresh.current = null;
      clearTimeout(pending);
      target?.removeEventListener('reset', onReset, true);
      target?.removeEventListener('submit', onSubmit, true);
      el.removeEventListener('focus', follow);
      el.removeEventListener('input', follow);
    };
  }, [input, latest]);
  useLayoutEffect(() => refresh.current?.());
}
