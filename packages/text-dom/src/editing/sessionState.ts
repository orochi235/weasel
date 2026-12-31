/** State that belongs to one edit session, so a render of any other reads none of it. */
import { useCallback, useState } from 'react';

/** The session a render shows, and the one whose overlay is publishing, which lags it until the overlay is replaced. */
export interface PublishingSession {
  readonly session: number;
  readonly publishingRef: { readonly current: number };
}

/** A value published by one session: `none` in a render of another. The setter takes the change to make to it. */
export function useSessionState<T>(
  { session, publishingRef }: PublishingSession,
  none: T,
): [T, (change: (prev: T) => T) => void] {
  const [held, setHeld] = useState({ session, value: none });
  const publish = useCallback((change: (prev: T) => T) => {
    const from = publishingRef.current;
    setHeld((prior) => {
      const prev = prior.session === from ? prior.value : none;
      const value = change(prev);
      // Another session's value is let go even where nothing shows of it, or it would be held until the next publish.
      const kept = Object.is(value, prior.value) && (prior.session === from || Object.is(value, none));
      return kept ? prior : { session: from, value };
    });
  }, [publishingRef, none]);
  return [held.session === session ? held.value : none, publish];
}
