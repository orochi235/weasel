import { useState } from 'react';
import { createClaims, createHolds } from '@weasel-js/registry';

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
  /** Calls `listener` with each new traced key, only when it differs from the last. Returns the unsubscribe. */
  subscribe: (listener: (key: string | null) => void) => () => void;
  /** Claims `key` for one tile while the pointer is over it or focus is on it. Returns this claim's release. */
  claim: (source: TileTraceSource, key: string) => () => void;
}

function createTileTrace(): TileTrace {
  const claims = { hover: createClaims<string>(), focus: createClaims<string>() };
  const listeners = createHolds<(key: string | null) => void>();
  let traced: string | null = null;
  const settle = (): void => {
    const next = claims.hover.current() ?? claims.focus.current() ?? null;
    if (next === traced) return;
    traced = next;
    for (const listener of [...listeners.keys()]) {
      // A listener that moved the trace itself has already told every listener the newer key.
      if (traced !== next) return;
      listener(next);
    }
  };
  return {
    current: () => traced,
    subscribe: listeners.hold,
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
