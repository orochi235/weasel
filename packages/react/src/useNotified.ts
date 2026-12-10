import { useSyncExternalStore } from 'react';
import { createPart } from '@weasel-js/registry';

/** Something that calls `fn` on each change it makes, until the returned function stops it. */
export interface Notifier {
  subscribe(fn: () => void): () => void;
}

/**
 * How many times each source has notified since anything first read it here, and React's listeners for it. One
 * subscription on the source moves the count before telling React, whatever order the source calls its listeners in.
 */
const notifiedOf = createPart((source: Notifier): { n: number; subscribe: (fn: () => void) => () => void } => {
  const listeners = new Set<() => void>();
  const c = {
    n: 0,
    subscribe: (fn: () => void): (() => void) => {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
  // Held for the source's life, so a change between a render and its effect is counted too.
  source.subscribe(() => {
    c.n++;
    for (const fn of [...listeners]) fn();
  });
  return c;
});

/**
 * Re-renders on each change `source.subscribe` reports, and returns how many there have been. For a source read as
 * plain properties, with no snapshot of its own: a change made after the render read it and before an effect could
 * subscribe still re-renders, as `useSyncExternalStore` promises. `null` subscribes to nothing.
 */
export function useNotified(source: Notifier | null): number {
  const notified = source === null ? null : notifiedOf(source);
  const read = () => notified?.n ?? 0;
  return useSyncExternalStore(notified === null ? NONE : notified.subscribe, read, read);
}

const NONE = (): (() => void) => () => {};
