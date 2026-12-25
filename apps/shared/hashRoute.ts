import { useEffect, useSyncExternalStore } from 'react';

/** The route a `#/route` hash names among `routes`, else `fallback`. */
export function hashRoute<R extends string>(hash: string, routes: readonly R[], fallback: R): R {
  const named = hash.replace(/^#\/?/, '');
  return (routes as readonly string[]).includes(named) ? (named as R) : fallback;
}

function subscribe(listener: () => void): () => void {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

function currentHash(): string {
  return window.location.hash;
}

/** The route the page's `#/route` hash names, following the hash as it changes. */
export function useHashRoute<R extends string>(routes: readonly R[], fallback: R): R {
  return hashRoute(useSyncExternalStore(subscribe, currentHash), routes, fallback);
}

/**
 * {@link useHashRoute}, with the hash rewritten to the route's own `#/route` whenever it names it another way or
 * names no route. Keyed on the hash itself, not the route it resolves to: `#palette` while on `#/palette` resolves
 * to the same route and still gets rewritten.
 */
export function useCanonicalHashRoute<R extends string>(routes: readonly R[], fallback: R): R {
  const hash = useSyncExternalStore(subscribe, currentHash);
  const route = hashRoute(hash, routes, fallback);
  useEffect(() => {
    if (hash !== `#/${route}`) window.history.replaceState(null, '', `#/${route}`);
  }, [hash, route]);
  return route;
}
