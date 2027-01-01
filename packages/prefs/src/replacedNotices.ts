// What replacing a layer told subscribers of, or left untold, set against the
// notices its caches had raised by then and not told yet: those speak of
// changes the replacement already read. Nothing raised later is touched.

import type { RecordChange } from '@weasel-js/storage';
import { prefStoredSelectors } from '@weasel-js/prefs-schema/internal';
import { isApart } from './layerNotices';
import type { LayerCache } from './layers';
import { reachSplit, type Snapshot } from './snapshot';

type Told = Map<string, RecordChange['origin']>;

/** What is known of a leaf until a cache has told the last of the notices it had raised when a layer was replaced. */
interface Known {
  /** How many the cache had raised. */
  raised: number;
  /** The leaf as subscribers were last told of it; `undefined` where the replacement changed it and did not say so. */
  at: Snapshot | undefined;
}

/** The notices still to come when a layer was replaced. */
export interface ReplacedNotices {
  /** Take note that a replacement told of the leaves at `paths`, having found the store at `before`. */
  replaced(paths: readonly string[], before: Snapshot): void;
  /** `told`, the leaves to tell of for a notice of `changes` to `cache`, put right where it was raised before a replacement:
   *  less those subscribers were told of since and that say the same still, and with those the replacement left untold. */
  putRight(told: Told, changes: readonly RecordChange[], cache: LayerCache): Told;
  /** Take note that the leaves at `paths` were told of as they are now. */
  told(paths: Iterable<string>): void;
}

/** Whether the leaf at `path`, and each selector it is split by, says in `now` what it did in `then`. */
function saysTheSame(then: Snapshot, now: Snapshot, path: string, seen: Set<string> = new Set()): boolean {
  if (seen.has(path)) return true;
  seen.add(path);
  return !isApart(then, now, path) && [...prefStoredSelectors(now.held.get(path))].every((selector) => saysTheSame(then, now, selector, seen));
}

/** For the store that reads `caches`, as `current` has it. */
export function createReplacedNotices(caches: () => readonly LayerCache[], current: () => Snapshot): ReplacedNotices {
  const known = new WeakMap<LayerCache, Map<string, Known>>();
  const draining = new WeakSet<LayerCache>();
  const releaseWhenTold = (cache: LayerCache): void => {
    if (draining.has(cache)) return;
    draining.add(cache);
    queueMicrotask(() => {
      draining.delete(cache);
      const leaves = known.get(cache);
      const told = cache.notices?.told;
      if (!leaves || told === undefined) return;
      for (const [path, { raised }] of leaves) if (raised <= told) leaves.delete(path);
      if (leaves.size === 0) known.delete(cache);
    });
  };
  return {
    replaced: (paths, before) => {
      const now = current();
      const listed = new Set(paths);
      const untold = [...now.byPath.keys()].filter((path) => !listed.has(path) && isApart(before, now, path));
      for (const cache of new Set(caches())) {
        const { notices } = cache;
        if (!notices || notices.told === notices.raised) {
          known.delete(cache);
          continue;
        }
        const leaves = known.get(cache) ?? new Map<string, Known>();
        for (const path of listed) leaves.set(path, { raised: notices.raised, at: now });
        for (const path of untold) leaves.set(path, { raised: notices.raised, at: undefined });
        known.set(cache, leaves);
        releaseWhenTold(cache);
      }
    },
    putRight: (told, changes, cache) => {
      const leaves = known.get(cache);
      if (!leaves) return told;
      const now = current();
      const index = cache.notices!.told + 1;
      const left: Told = new Map();
      for (const { name, origin } of changes) {
        const leaf = leaves.get(name);
        if (leaf && !leaf.at && index <= leaf.raised) left.set(name, origin);
      }
      reachSplit(left, now, now);
      const out: Told = new Map([...told, ...left]);
      for (const [path, { raised, at }] of leaves) {
        // Kept until a later one: another layer over the same cache may still have to hear the last of them.
        if (index > raised) leaves.delete(path);
        else if (at && saysTheSame(at, now, path)) out.delete(path);
      }
      if (leaves.size === 0) known.delete(cache);
      else releaseWhenTold(cache);
      return out;
    },
    told: (paths) => {
      const noted = caches().flatMap((cache) => known.get(cache) ?? []);
      if (noted.length === 0) return;
      const now = current();
      for (const path of paths) {
        for (const leaves of noted) {
          const leaf = leaves.get(path);
          if (leaf) leaf.at = now;
        }
      }
    },
  };
}
