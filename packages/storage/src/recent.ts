import { after } from '@weasel-js/registry';

/** The longest a store remembers a name it wrote, to read back a change heard for it that may predate the write: past
 *  it, a change is taken as it comes (ruled 2026-12-06), and the names stay bounded whatever the retry cap. */
export const WRITTEN_MS = 30_000;

/** The names added in the last `ms`, so the set stays bounded. */
export interface Recent {
  has(name: string): boolean;
  add(name: string): void;
  clear(): void;
}

export function createRecent(ms: number): Recent {
  const names = new Map<string, { at: number; forget: () => void }>();
  return {
    // By the clock: a tab suspended past the deadline may ask before the timer that forgets the name has run.
    has: (name) => {
      const added = names.get(name);
      return added !== undefined && Date.now() - added.at < ms;
    },
    add: (name) => {
      names.get(name)?.forget();
      names.set(name, { at: Date.now(), forget: after(ms, () => names.delete(name), false) });
    },
    clear: () => {
      for (const { forget } of names.values()) forget();
      names.clear();
    },
  };
}
