import { vi } from 'vitest';
import type { ColorScheme } from '../colorScheme';

/** One `change` listener on one stubbed list. */
export interface MediaSubscription {
  readonly media: string;
  readonly listener: () => void;
}

/** Changes what the stubbed media queries answer and fires `change` on every list handed out; `listeners` holds the subscriptions open. */
export type MediaSetter<T> = ((next: T) => void) & { listeners: Set<MediaSubscription> };

/**
 * Stub the global `matchMedia` so a query matches when `matches(query, value)` says so, starting from `initial`.
 * Each list handed out keeps its own listeners, as a browser's do. Undo with `vi.unstubAllGlobals()`.
 */
export function stubMatchMedia<T>(initial: T, matches: (query: string, value: T) => boolean): MediaSetter<T> {
  let current = initial;
  const listeners = new Set<MediaSubscription>();
  vi.stubGlobal('matchMedia', (query: string) => {
    const own = new Map<() => void, MediaSubscription>();
    return {
      media: query,
      get matches() { return matches(query, current); },
      addEventListener: (_: 'change', listener: () => void) => {
        if (own.has(listener)) return;
        const subscription = { media: query, listener };
        own.set(listener, subscription);
        listeners.add(subscription);
      },
      removeEventListener: (_: 'change', listener: () => void) => {
        const subscription = own.get(listener);
        if (!subscription) return;
        own.delete(listener);
        listeners.delete(subscription);
      },
    };
  });
  const set = (next: T) => {
    current = next;
    for (const subscription of [...listeners]) {
      if (listeners.has(subscription)) subscription.listener();
    }
  };
  return Object.assign(set, { listeners });
}

/** `prefers-color-scheme` answers `scheme`. */
export const stubColorScheme = (scheme: ColorScheme): MediaSetter<ColorScheme> =>
  stubMatchMedia(scheme, (query, current) => query.includes(`prefers-color-scheme: ${current}`));

/** `(prefers-reduced-motion: reduce)` matches when `reduce` says so. */
export const stubReducedMotion = (reduce: boolean): MediaSetter<boolean> =>
  stubMatchMedia(reduce, (query, current) => current && query.includes('prefers-reduced-motion: reduce'));
