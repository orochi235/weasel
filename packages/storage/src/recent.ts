import { after } from '@weasel-js/registry';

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
      forgetting.set(name, after(ms, () => forgetting.delete(name)));
    },
    clear: () => {
      for (const cancel of forgetting.values()) cancel();
      forgetting.clear();
    },
  };
}
