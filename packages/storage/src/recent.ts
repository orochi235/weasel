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
  const forgetting = new Map<string, () => void>();
  return {
    has: (name) => forgetting.has(name),
    add: (name) => {
      forgetting.get(name)?.();
      forgetting.set(name, after(ms, () => forgetting.delete(name), false));
    },
    clear: () => {
      for (const cancel of forgetting.values()) cancel();
      forgetting.clear();
    },
  };
}
