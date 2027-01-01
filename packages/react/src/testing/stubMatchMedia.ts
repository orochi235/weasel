import { vi } from 'vitest';
import { DEFAULT_MEDIA_ENVIRONMENT, evaluateMediaQuery, type SvgMediaEnvironment } from '@weasel-js/svg';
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
  const lists: { list: ReturnType<typeof mediaList>; answer: boolean }[] = [];
  vi.stubGlobal('matchMedia', (query: string) => {
    const list = mediaList(query, () => matches(query, current), (subscription, added) => {
      if (added) listeners.add(subscription);
      else listeners.delete(subscription);
    });
    lists.push({ list, answer: matches(query, current) });
    return list;
  });
  const update = (next: T) => {
    current = next;
    const changed: typeof lists = [];
    for (const entry of lists) {
      const answer = matches(entry.list.media, current);
      if (answer === entry.answer) continue;
      entry.answer = answer;
      changed.push(entry);
    }
    for (const { list, answer } of changed) {
      const init = { media: list.media, matches: answer };
      const event = typeof MediaQueryListEvent === 'function'
        ? new MediaQueryListEvent('change', init)
        : Object.assign(new Event('change'), init);
      list.dispatchEvent(event);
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

function preferenceMatches(query: string, preferences: Partial<SvgMediaEnvironment>): boolean {
  return evaluateMediaQuery(query, {
    ...DEFAULT_MEDIA_ENVIRONMENT,
    width: window.innerWidth,
    height: window.innerHeight,
    ...preferences,
  });
}

/** Evaluate media queries with `scheme` as the preferred color scheme. */
export const stubColorScheme = (scheme: ColorScheme): MediaSetter<ColorScheme> =>
  stubMatchMedia(scheme, (query, current) => preferenceMatches(query, { prefersColorScheme: current }));

/** Evaluate media queries with reduced motion enabled when `reduce` says so. */
export const stubReducedMotion = (reduce: boolean): MediaSetter<boolean> =>
  stubMatchMedia(reduce, (query, current) => preferenceMatches(query, { prefersReducedMotion: current ? 'reduce' : 'no-preference' }));
