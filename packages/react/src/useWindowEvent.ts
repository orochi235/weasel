import { useEffect, useInsertionEffect, useLayoutEffect, useRef } from 'react';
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
 * `passive` or `enabled` does, before any layout effect of that commit runs.
 * On React before 19.2, a caller removed while a Suspense boundary hides it stops in that commit's passive effects.
 */
export function useWindowEvent<K extends keyof WindowEventMap>(
  type: K,
  handler: (event: WindowEventMap[K]) => void,
  options?: WindowEventOptions,
): void {
  const capture = options?.capture ?? false;
  const passive = options?.passive;
  const enabled = options?.enabled ?? true;
  const committed = useLatest(handler);
  /** Whether the caller's effects are connected: not before its first layout effect, nor while an Activity hides it. */
  const connected = useRef(false);
  const listening = useRef<{ on(): void; off(): void } | null>(null);
  useInsertionEffect(() => {
    if (!enabled || typeof window === 'undefined') return;
    const listener = (event: WindowEventMap[K]) => committed.current(event);
    const subscription = {
      on: () => window.addEventListener(type, listener, { capture, passive }),
      off: () => window.removeEventListener(type, listener, { capture }),
    };
    listening.current = subscription;
    if (connected.current) subscription.on();
    return () => {
      subscription.off();
      listening.current = null;
    };
  }, [type, capture, passive, enabled, committed]);
  const connect = () => {
    connected.current = true;
    listening.current?.on();
  };
  useLayoutEffect(connect, []);
  useEffect(() => {
    connect();
    return () => {
      connected.current = false;
      listening.current?.off();
    };
  }, []);
}
