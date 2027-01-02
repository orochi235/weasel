// Keeping a store in memory for a while, over values set for that while.

import type { PrefSelection } from '@weasel-js/prefs-schema';
import type { OpenedLayers } from './layeredSource';
import { applyPreferencePatch } from './patchWrites';
import type { Snapshot, Snapshots, SnapshotSource } from './snapshot';

/** What a store's holds are made over. */
export interface HoldsSource {
  source: SnapshotSource;
  opened: Pick<OpenedLayers, 'layers' | 'hold' | 'release'>;
  snapshots: Snapshots;
  write: (path: string, value: unknown, at: PrefSelection) => void;
  batch: (write: () => void) => void;
  /** Tell subscribers of the leaves at `paths`, `before` being what the store held until then. */
  tell: (paths: readonly string[], before: Snapshot) => void;
  isClosed: () => boolean;
}

/**
 * A store's holds, one at a time. Each has every layer read and written in a copy in memory, whatever its storage does and
 * whatever source `setLayer` gives it meanwhile, both of which are read once it ends.
 */
export function storeHolds({ source, opened, snapshots, write, batch, tell, isClosed }: HoldsSource) {
  let holding: object | undefined;
  /** Runs `swap`, which gives every layer another cache, and tells of what that changed. */
  const swapped = (swap: () => void): void => {
    // Nothing may have been read yet, and what changes is told by comparing with this.
    const before = snapshots.current();
    swap();
    // All of them are in place by now, so no leaf is told of for a value between two layers.
    tell([...new Set(opened.layers.flatMap((_, index) => snapshots.replaced(index)))], before);
  };
  return {
    hold(values: Readonly<Record<string, unknown>>): () => void {
      if (isClosed()) return () => {};
      const mine = {};
      try {
        batch(() => {
          holding = mine;
          swapped(opened.hold);
          applyPreferencePatch(source, Object.entries(values), (path) => snapshots.current().byPath.get(path), write);
        });
      } catch (error) {
        if (holding === mine) {
          holding = undefined;
          opened.release();
          opened.layers.forEach((_, index) => snapshots.replaced(index));
        }
        throw error;
      }
      return () => {
        if (holding !== mine) return;
        holding = undefined;
        if (!isClosed()) swapped(opened.release);
      };
    },
    /** End the hold there is, telling no one. */
    drop(): void {
      holding = undefined;
      opened.release();
    },
  };
}
