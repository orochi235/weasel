import { createEmitter } from '@weasel-js/registry';
import { useSyncExternalStore } from 'react';

/** What the parts of a lab claim a set of its key actions with, and the claims standing now. */
export interface KeyClaims<T> {
  readonly all: ReadonlySet<T>;
  /** Stand `claim` until the returned function is called. A value claimed twice stands until both are released. */
  claim: (claim: T) => () => void;
  subscribe: (listener: () => void) => () => void;
}

export function createKeyClaims<T>(): KeyClaims<T> {
  const all = new Set<T>();
  // How many claims stand on each value: two parts may claim with the same one.
  const holds = new Map<T, number>();
  const changes = createEmitter();
  const changed = () => changes.emit();
  return {
    all,
    claim: (claim) => {
      holds.set(claim, (holds.get(claim) ?? 0) + 1);
      all.add(claim);
      changed();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const left = (holds.get(claim) ?? 1) - 1;
        if (left > 0) {
          holds.set(claim, left);
          return;
        }
        holds.delete(claim);
        all.delete(claim);
        changed();
      };
    },
    subscribe: (listener) => changes.subscribe(listener),
  };
}

/** Whether anything claims `claims` now: its actions are registered only then, so a lab lists no keys nothing answers. */
export function useClaimed<T>(claims: KeyClaims<T>): boolean {
  const claimed = () => claims.all.size > 0;
  return useSyncExternalStore(claims.subscribe, claimed, claimed);
}
