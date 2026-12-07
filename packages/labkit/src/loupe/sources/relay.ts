import { createEmitter } from '@weasel-js/registry';

/** What a source's listeners hear through now: the thing it belongs to, compared by identity, and its subscription. */
export interface RelayFeed {
  owner: object;
  subscribe: (fn: () => void) => () => void;
}

/**
 * A source's own listeners, fed by whatever `feedOf` names at the time: a source read through a live getter
 * subscribes here rather than to a snapshot of it. `refresh` reads `feedOf` again and, when it names another owner,
 * moves over to it and tells every listener, since what they read changed with it. Nothing is subscribed upstream
 * while no one listens.
 */
export function createRelay(feedOf: () => RelayFeed | null) {
  const listeners = createEmitter();
  let owner: object | null = null;
  let off: (() => void) | null = null;
  /** Moves the upstream subscription to what `feedOf` names now; true when that changed it. */
  const bind = (): boolean => {
    const feed = listeners.size > 0 ? feedOf() : null;
    const next = feed?.owner ?? null;
    if (next === owner) return false;
    off?.();
    off = null;
    owner = next;
    if (feed) off = feed.subscribe(() => listeners.emit());
    return true;
  };
  return {
    subscribe(listener: () => void): () => void {
      const unsubscribe = listeners.subscribe(listener);
      bind();
      return () => {
        unsubscribe();
        if (listeners.size === 0) bind();
      };
    },
    refresh(): void {
      if (listeners.size > 0 && bind()) listeners.emit();
    },
  };
}
