import { vi } from 'vitest';
import type { ColorScheme } from '../colorScheme';

/** One `change` listener on one stubbed list. */
export interface MediaSubscription {
  readonly media: string;
  readonly listener: (event: MediaQueryListEvent) => void;
}

/** Changes the media answers and fires `change` on lists whose answer changed. `listeners` holds the open subscriptions. */
export type MediaSetter<T> = ((next: T) => void) & { listeners: Set<MediaSubscription> };

type Listener = MediaSubscription['listener'] | EventListenerObject;

function mediaList(
  media: string,
  read: () => boolean,
  subscriptionChanged: (subscription: MediaSubscription, added: boolean) => void,
) {
  const target = new EventTarget();
  const byPhase = [new Map<Listener, () => void>(), new Map<Listener, () => void>()] as const;
  const phase = (options?: boolean | EventListenerOptions) =>
    (typeof options === 'boolean' ? options : options?.capture) ? byPhase[1] : byPhase[0];

  const list = Object.assign(target, {
    media,
    addEventListener(type: string, original: Listener | null, options?: boolean | AddEventListenerOptions) {
      if (type !== 'change' || !original) return;
      const own = phase(options);
      const { once, signal } = typeof options === 'object' ? options : {};
      if (own.has(original) || signal?.aborted) return;
      const capture = own === byPhase[1];
      const listener = typeof original === 'function' ? original :
        (event: MediaQueryListEvent) => original.handleEvent(event);
      const subscription = { media, listener };
      const wrapped = (event: Event) => {
        if (once) remove();
        listener.call(target, event as MediaQueryListEvent);
      };
      const remove = () => {
        own.delete(original);
        EventTarget.prototype.removeEventListener.call(target, type, wrapped, capture);
        signal?.removeEventListener('abort', remove);
        subscriptionChanged(subscription, false);
      };
      own.set(original, remove);
      EventTarget.prototype.addEventListener.call(target, type, wrapped, options);
      signal?.addEventListener('abort', remove, { once: true });
      subscriptionChanged(subscription, true);
    },
    removeEventListener(type: string, listener: Listener | null, options?: boolean | EventListenerOptions) {
      if (type === 'change' && listener) phase(options).get(listener)?.();
    },
    addListener(listener: Listener | null) { list.addEventListener('change', listener); },
    removeListener(listener: Listener | null) { list.removeEventListener('change', listener); },
  });
  let onchange: Listener | null = null;
  const relay = (event: MediaQueryListEvent) => {
    if (typeof onchange === 'function') onchange.call(target, event);
  };
  return Object.defineProperties(list, {
    matches: { get: read },
    onchange: {
      get: () => onchange,
      set: (next: Listener | null) => {
        onchange = typeof next === 'function' ? next : null;
        if (onchange) list.addEventListener('change', relay);
        else list.removeEventListener('change', relay);
      },
    },
  });
}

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
