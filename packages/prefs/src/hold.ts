import type { OwnedRecordCache, RecordChange } from '@weasel-js/storage';

/** A change for every record that differs between `was` and `next`, as `next` holds it. */
export function changesBetween(was: OwnedRecordCache, next: OwnedRecordCache): RecordChange[] {
  const names = new Set([...was.entries().map(([n]) => n), ...next.entries().map(([n]) => n)]);
  return [...names].filter((n) => !next.sameStored(was.get(n), next.get(n)))
    .map((name): RecordChange => ({ name, value: next.get(name), origin: 'local' }));
}

/**
 * A store's holds over `persistent`, one at a time: each reads a detached copy, heard through `heard`, and `swap` puts
 * the store onto the records it is handed. `hold`'s `start` runs `take`, which swaps to the copy, beside whatever it
 * writes; its release swaps back unless `done` (the store closed) or a later hold replaced it.
 */
export function holdsOver(
  persistent: OwnedRecordCache, heard: (changes: readonly RecordChange[]) => void, swap: (next: OwnedRecordCache) => void,
) {
  let holding: { off: () => void } | null = null;
  return {
    hold(start: (take: () => void) => void, done: () => boolean): () => void {
      holding?.off();
      const copy = persistent.detached();
      const mine = { off: copy.subscribe(heard) };
      holding = mine;
      start(() => swap(copy));
      return () => {
        if (holding !== mine) return;
        mine.off();
        holding = null;
        if (!done()) swap(persistent);
      };
    },
    drop(): void {
      holding?.off();
      holding = null;
    },
  };
}
