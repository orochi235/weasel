import { useSyncExternalStore } from 'react';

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
