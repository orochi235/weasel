/** A stand-in `MediaQueryList`, shared by `stubMatchMedia` and the leak probe, which must not import vitest. */

import { onAbort } from './onAbort';

/** One `change` listener on one stubbed list. */
export interface MediaSubscription {
  readonly media: string;
  readonly listener: (event: MediaQueryListEvent) => void;
}

type Listener = MediaSubscription['listener'] | EventListenerObject;

interface Held {
  signal: AbortSignal | undefined;
  remove(): void;
}

/**
 * A stand-in `MediaQueryList` whose answer is `read()`: a real `EventTarget` that keeps a listener's capture phases
 * apart, honors `once` and `signal`, counts a set `onchange` as one subscription, takes `addListener` and
 * `removeListener` as the non-capture forms, and reports each subscription as it is added or removed. `Target` is the
 * `EventTarget` of the window the list belongs to.
 */
export function mediaList(
  media: string,
  read: () => boolean,
  subscriptionChanged: (subscription: MediaSubscription, added: boolean) => void,
  Target: typeof EventTarget = EventTarget,
) {
  const target = new Target();
  const byPhase = [new Map<Listener, Held>(), new Map<Listener, Held>()] as const;
  const phase = (options?: boolean | EventListenerOptions) =>
    (typeof options === 'boolean' ? options : options?.capture) ? byPhase[1] : byPhase[0];

  const list = Object.assign(target, {
    media,
    addEventListener(type: string, original: Listener | null, options?: boolean | AddEventListenerOptions) {
      if (type !== 'change' || !original) return;
      const own = phase(options);
      const { once, signal } = typeof options === 'object' ? options : {};
      // The platform took an aborted listener off before the `abort` event, whose listeners can be running now.
      if (own.get(original)?.signal?.aborted) own.get(original)!.remove();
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
        Target.prototype.removeEventListener.call(target, type, wrapped, capture);
        unhear?.();
        subscriptionChanged(subscription, false);
      };
      own.set(original, { signal, remove });
      Target.prototype.addEventListener.call(target, type, wrapped, options);
      const unhear = signal && onAbort(signal, remove);
      subscriptionChanged(subscription, true);
    },
    removeEventListener(type: string, listener: Listener | null, options?: boolean | EventListenerOptions) {
      if (type === 'change' && listener) phase(options).get(listener)?.remove();
    },
    addListener(listener: Listener | null) { list.addEventListener('change', listener); },
    removeListener(listener: Listener | null) { list.removeEventListener('change', listener); },
  });
  let onchange: Listener | null = null;
  const relay = (event: MediaQueryListEvent) => {
    if (typeof onchange === 'function') onchange.call(target, event);
  };
  Object.defineProperties(list, {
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
  return list as typeof list & { readonly matches: boolean; onchange: Listener | null };
}
