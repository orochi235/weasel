import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Ends the host's own opacity transition at once, so what runs next (an audit) sees the story at full opacity. Waiting
 * it out would hang in a hidden document, where no frames run; an environment without `getAnimations` has none.
 */
function finishReveal(host: HTMLElement): void {
  for (const animation of host.getAnimations?.() ?? []) {
    if ('transitionProperty' in animation && animation.transitionProperty === 'opacity') animation.finish();
  }
}

/**
 * Keeps `host` inert while `pending`, as the one writer of its `inert`, so focus never lands on controls nobody can
 * see. Returns a wait that resolves true once the reveal (`pending` false) has reached the DOM, with the host's fade
 * finished, or false if the host unmounts first; an already revealed host answers at once.
 */
export function useHostReveal(host: HTMLElement | null, pending: boolean): () => Promise<boolean> {
  const revealed = useRef(false);
  const waiters = useRef<((revealed: boolean) => void)[]>([]);
  const unmounted = useRef(false);
  const hostRef = useRef(host);

  useLayoutEffect(() => {
    hostRef.current = host;
    host?.toggleAttribute('inert', pending);
    revealed.current = !pending;
    if (!pending && host && waiters.current.length > 0) {
      finishReveal(host);
      for (const resolve of waiters.current.splice(0)) resolve(true);
    }
  }, [host, pending]);

  useEffect(() => {
    unmounted.current = false;
    const waiting = waiters.current;
    return () => {
      unmounted.current = true;
      for (const resolve of waiting.splice(0)) resolve(false);
    };
  }, []);

  return useCallback((): Promise<boolean> => {
    if (unmounted.current) return Promise.resolve(false);
    if (revealed.current) {
      if (hostRef.current) finishReveal(hostRef.current);
      return Promise.resolve(true);
    }
    return new Promise((resolve) => waiters.current.push(resolve));
  }, []);
}
