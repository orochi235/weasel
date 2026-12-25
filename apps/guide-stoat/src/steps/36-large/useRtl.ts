import { useCallback, useSyncExternalStore, type RefObject } from 'react';

/** Whether an element is laid out right to left, followed as a `dir` on it or on anything around it changes. */
export function useRtl(ref: RefObject<HTMLElement | null>): boolean {
  const subscribe = useCallback((changed: () => void) => {
    const observer = new MutationObserver(changed);
    observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['dir'] });
    return () => observer.disconnect();
  }, []);
  return useSyncExternalStore(subscribe, () => ref.current !== null && getComputedStyle(ref.current).direction === 'rtl');
}
