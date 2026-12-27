import { setOwn } from '@weasel-js/registry';
import { isPrefScope, repairPrefValue, type PrefSelection } from '@weasel-js/prefs-schema';
import type { OwnedRecordCache, RecordChange } from '@weasel-js/storage';
import { readSelectorsOf, writtenSelectorsOf } from './selectors';
import type { SnapshotSource } from './snapshot';

/** The writes setting `values`, by leaf path, over what a store holds: each lands where a read under the selectors
 *  among them finds it, whatever order they come in. A path that names no leaf is left out. */
export function heldWrites(source: SnapshotSource, values: Readonly<Record<string, unknown>>): [path: string, value: unknown, at: PrefSelection][] {
  const selectors = readSelectorsOf(source);
  const at: Record<string, string> = {};
  const writes = Object.entries(values).flatMap(([path, value]) => {
    const leaf = source.leaves.get(path);
    if (!leaf) return [];
    // A whole scope replaces what is held under any selection. A selector's own value settles what is split by it.
    if (isPrefScope(value)) return [{ path, value, rank: 0 }];
    if (!selectors.has(path)) return [{ path, value, rank: 3 }];
    const option = repairPrefValue(leaf, value, source.validators);
    if (typeof option === 'string') setOwn(at, path, option);
    return [{ path, value, rank: writtenSelectorsOf(source, leaf).length === 0 ? 1 : 2 }];
  });
  return writes.sort((a, b) => a.rank - b.rank).map(({ path, value }) => [path, value, at]);
}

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
