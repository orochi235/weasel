import { useState } from 'react';
import { createClaims, createEmitter } from '@weasel-js/registry';

/** What a claim on a trace comes from: the pointer over a tile, or keyboard focus on it. */
export type TileTraceSource = 'hover' | 'focus';

/**
 * The key one or more tile charts trace, held as a claim per hovered or focused tile. The latest hover still held is
 * traced, or else the latest focus. A release drops only its own claim, so one tile or chart letting go never
 * clears what another still holds.
 */
export interface TileTrace {
  /** The key traced now, `null` when nothing claims one. */
  current: () => string | null;
  /** Calls `listener` with each new traced key, only when it differs from the last one `listener` was told (or, first,
   *  the key traced when it subscribed), even when a listener moves the trace while others are being told. One
   *  function subscribed twice is called once. A listener unsubscribed before its turn is not called, and one that
   *  throws is logged rather than thrown into the claim. Returns this subscription's unsubscribe. */
  subscribe: (listener: (key: string | null) => void) => () => void;
  /** Claims `key` for one tile while the pointer is over it or focus is on it. Returns this claim's release. */
  claim: (source: TileTraceSource, key: string) => () => void;
}

function createTileTrace(): TileTrace {
  const claims = { hover: createClaims<string>(), focus: createClaims<string>() };
  const emitter = createEmitter();
  /** Per listener function, the one notifier the emitter holds for it and the last key it was told. */
  const told = new Map<(key: string | null) => void, { notify: () => void; last: string | null; count: number }>();
  let traced: string | null = null;
  const settle = (): void => {
    const next = claims.hover.current() ?? claims.focus.current() ?? null;
    if (next === traced) return;
    traced = next;
    emitter.emit();
  };
  return {
    current: () => traced,
    subscribe: (listener) => {
      let entry = told.get(listener);
      if (!entry) {
        const fresh = { last: traced, count: 0, notify: () => {
          // A listener that moved the trace has told everyone the newer key already; each hears a key once.
          if (fresh.last === traced) return;
          fresh.last = traced;
          listener(traced);
        } };
        entry = fresh;
        told.set(listener, entry);
      }
      const mine = entry;
      mine.count += 1;
      const off = emitter.subscribe(mine.notify);
      let ended = false;
      return () => {
        if (ended) return;
        ended = true;
        off();
        mine.count -= 1;
        if (mine.count === 0 && told.get(listener) === mine) told.delete(listener);
      };
    },
    claim: (source, key) => {
      const claim = (source === 'hover' ? claims.hover : claims.focus).claim(key);
      settle();
      return () => {
        claim.release();
        settle();
      };
    },
  };
}

/** A trace to share between tile charts: pass it to each `TileStacks` and `TileShelf` as `trace`. The same object for
 *  the component's life; a change to it re-renders the charts, not the component holding it. */
export function useTileTrace(): TileTrace {
  const [trace] = useState(createTileTrace);
  return trace;
}
