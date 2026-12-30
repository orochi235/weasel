// What a store's subscribers last heard of each leaf, while changes made by one
// of them follow each other. A notice says what the store reads as it goes out,
// so where two changes hide each other it may tell of a value between them,
// which no notice of either corrects.

import { isApart, readsApart } from './layerNotices';
import type { Snapshot } from './snapshot';

/** What some of the subscribers know: those there when it began, or one added since. */
interface Known {
  /** What the store read then; `undefined` for a store no one had read. */
  from: Snapshot | undefined;
  /** Each leaf they were told of since, as it was then. */
  told: Map<string, Snapshot>;
}

/** What a store's subscribers last heard of each leaf. */
export interface HeardLeaves {
  /** Take `before` for what they knew at first, where that is not known. */
  began(before: Snapshot): void;
  /** Take note that a notice is going out, telling of the leaves at `paths` as they are now. */
  told(paths: readonly string[]): void;
  /** Take note of a subscriber added now, who may have missed what the others were told. */
  joined(): void;
  /** The leaves some subscriber last heard of as something else than they are, once nothing is left that would tell of
   *  them: none while a notice is awaited. One no notice named counts where its value differs. */
  late(): string[];
}

/** For the subscribers of the store `current` reads, who know `from`. `isAwaited` says whether a cache has raised a notice
 *  the store has not heard; while it can't say, answering `undefined`, no leaf is late. */
export function createHeardLeaves(current: () => Snapshot, isAwaited: () => boolean | undefined, from: Snapshot | undefined): HeardLeaves {
  let known: Known[] = [{ from, told: new Map() }];
  /** How many notices went out since every subscriber was up to date. */
  let notices = 0;
  return {
    began: (before) => { known[0]!.from ??= before; },
    told: (paths) => {
      notices++;
      const now = current();
      for (const { told } of known) for (const path of paths) told.set(path, now);
    },
    joined: () => {
      if (notices > 0 || isAwaited()) known.push({ from: current(), told: new Map() });
    },
    late: () => {
      const awaited = isAwaited();
      if (notices === 0 || awaited) return [];
      const now = current();
      const isLate = (path: string): boolean => known.some(({ from: first, told }) => {
        const last = told.get(path);
        return last ? isApart(last, now, path) : first !== undefined && readsApart(first, now, path);
      });
      // Any change after the first notice would have raised a second.
      const late = notices > 1 && awaited !== undefined ? [...now.byPath.keys()].filter(isLate) : [];
      if (late.length === 0) {
        known = [{ from: now, told: new Map() }];
        notices = 0;
      }
      return late;
    },
  };
}
