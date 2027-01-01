/** Which of a story's own config writes the config it renders with already holds. */
import { createEmitter } from '@weasel-js/registry';
import { type Context, createContext, useLayoutEffect, useMemo, useState } from 'react';
import type { StoryContext } from '../story/types';

type SetConfig = StoryContext['setConfig'];

/** A story's `setConfig` calls, counted from 1 as its host was sent them. */
export interface ConfigWrites {
  /** How many calls there have been: read right after one, its number. */
  sent(): number;
  /** How many the committed config includes, those the host dropped too. Never ahead of the config; it may trail it. */
  taken(): number;
  subscribe(listener: () => void): () => void;
}

/** The host's half of a {@link ConfigWrites}. */
export interface ConfigWritesSource extends ConfigWrites {
  /** `write`, each call counted before it is made. */
  counted(write: SetConfig): SetConfig;
  /** Says the story has committed a config including the first `count` calls. */
  take(count: number): void;
}

export function createConfigWrites(): ConfigWritesSource {
  let sent = 0;
  let taken = 0;
  const changed = createEmitter();
  return {
    sent: () => sent,
    taken: () => taken,
    subscribe: changed.subscribe,
    counted: (write) => (path, value) => {
      sent += 1;
      write(path, value);
    },
    take(count) {
      if (count <= taken) return;
      taken = count;
      changed.emit();
    },
  };
}

/** What a host counting nothing gives, where no write is waited for. */
const UNCOUNTED: ConfigWrites = { sent: () => 0, taken: () => 0, subscribe: () => () => {} };

export const ConfigWritesContext: Context<ConfigWrites> = createContext<ConfigWrites>(UNCOUNTED);

/**
 * Counts a story's writes through `write`, a stable function, for a host in the story's own document. The count is state
 * set after the write, so it commits with the config holding that write or later.
 */
export function useConfigWrites(write: SetConfig): { setConfig: SetConfig; writes: ConfigWrites } {
  const [writes] = useState(createConfigWrites);
  const [count, setCount] = useState(0);
  const setConfig = useMemo(
    () =>
      writes.counted((path, value) => {
        try {
          write(path, value);
        } finally {
          setCount(writes.sent());
        }
      }),
    [writes, write],
  );
  useLayoutEffect(() => writes.take(count), [writes, count]);
  return { setConfig, writes };
}
