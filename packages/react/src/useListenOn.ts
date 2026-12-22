import { useLayoutEffect, useRef, type RefObject } from 'react';
import { useElementTracking } from './useElementTracking';

/**
 * Runs `attach` on the element `ref` holds after each commit, and the teardown it returns when that element changes,
 * `key` changes, `attach` turns null, or the component unmounts: so listeners follow a root that is replaced, or that
 * appears after the first commit, under the same ref object. `attach` is called only on such a change, so it reads
 * anything that changes without `key` through a ref. Child-only changes are detected through DOM mutations in known
 * roots. A ref assignment without a DOM mutation or an initial target in an unknown document waits for an owner commit.
 */
export function useListenOn<E extends Element>(ref: RefObject<E | null>, attach: ((el: E) => () => void) | null, key = ''): void {
  const held = useRef<{ el: E; key: string; off: () => void } | null>(null);
  useElementTracking(ref, (rootsChanged) => {
    const el = attach === null ? null : ref.current;
    const was = held.current;
    if (!rootsChanged && was !== null && was.el === el && was.key === key) return;
    was?.off();
    held.current = el === null || attach === null ? null : { el, key, off: attach(el) };
  });
  useLayoutEffect(() => () => {
    held.current?.off();
    held.current = null;
  }, []);
}
