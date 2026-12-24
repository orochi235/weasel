import { useEffect, useInsertionEffect, useRef } from 'react';
import { useLatest } from './useLatest';

/** How {@link useWindowEvent} listens. */
export interface WindowEventOptions {
  /** Listen in the capture phase, ahead of every listener on the document. */
  capture?: boolean;
  passive?: boolean;
  /** Listen only while true. True by default. */
  enabled?: boolean;
}

/**
 * Call `handler` for each `type` event on the window while the caller is mounted. The handler is the one from the
 * last committed render, so a new closure each render never re-subscribes; only a change to `type`, `capture`,
 * `passive` or `enabled` does. An event reaching a listener the last commit has replaced or disabled, before its
 * passive cleanup removes it, is dropped rather than handed to the new handler.
 */
export function useWindowEvent<K extends keyof WindowEventMap>(
  type: K,
  handler: (event: WindowEventMap[K]) => void,
  options?: WindowEventOptions,
): void {
  const capture = options?.capture ?? false;
  const passive = options?.passive;
  const enabled = options?.enabled ?? true;
  const committed = useLatest({ handler, type, capture, passive, enabled });
  const mounted = useRef(false);
  useInsertionEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const listener = (event: WindowEventMap[K]) => {
      const now = committed.current;
      if (!mounted.current || !now.enabled || now.type !== type || now.capture !== capture || now.passive !== passive) return;
      now.handler(event);
    };
    window.addEventListener(type, listener, { capture, passive });
    return () => window.removeEventListener(type, listener, { capture });
  }, [type, capture, passive, enabled, committed]);
}
