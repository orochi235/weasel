import { vi } from 'vitest';
import type { ColorScheme } from '../colorScheme';
import { mediaList, type MediaSubscription } from './mediaList';

export type { MediaSubscription } from './mediaList';

/** Changes the media answers and fires `change` on lists whose answer changed. `listeners` holds the open subscriptions. */
export type MediaSetter<T> = ((next: T) => void) & { listeners: Set<MediaSubscription> };

/**
 * Stub the global `matchMedia` so a query matches when `matches(query, value)` says so, starting from `initial`.
 * Each list handed out keeps its own listeners, as a browser's do. A value set from inside a listener takes effect
 * once every list has heard the running change. Undo with `vi.unstubAllGlobals()`.
 */
export function stubMatchMedia<T>(initial: T, matches: (query: string, value: T) => boolean): MediaSetter<T> {
  let current = initial;
  const listeners = new Set<MediaSubscription>();
  const active = new Map<ReturnType<typeof mediaList>, boolean>();
  vi.stubGlobal('matchMedia', (query: string) => {
    let count = 0;
    const list = mediaList(query, () => matches(query, current), (subscription, added) => {
      if (added) {
        listeners.add(subscription);
        if (++count === 1) active.set(list, matches(query, current));
      } else {
        listeners.delete(subscription);
        if (--count === 0) active.delete(list);
      }
    });
    return list;
  });
  const update = (next: T) => {
    current = next;
    const changed: { list: ReturnType<typeof mediaList>; answer: boolean }[] = [];
    for (const [list, previous] of active) {
      const answer = matches(list.media, current);
      if (answer === previous) continue;
      active.set(list, answer);
      changed.push({ list, answer });
    }
    for (const { list, answer } of changed) {
      if (active.has(list)) list.dispatchEvent(Object.assign(new Event('change'), { media: list.media, matches: answer }));
    }
  };
  const queued: T[] = [];
  let updating = false;
  const set = (next: T) => {
    queued.push(next);
    if (updating) return;
    updating = true;
    try {
      while (queued.length > 0) update(queued.shift() as T);
    } finally {
      queued.length = 0;
      updating = false;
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
