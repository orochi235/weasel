// What a store of several layers tells of a change to one of them. A layer's
// cache speaks for itself alone, so a change to one layer may be heard after a
// later one to another: each is judged on its own, with the others as they are.

import { deepEqual } from '@weasel-js/registry';
import { LOCKS_RECORD } from '@weasel-js/prefs-schema';
import type { LayerCache } from './layers';
import type { RecordChange } from '@weasel-js/storage';
import { reachSplit, type Snapshot } from './snapshot';

/** Some records, by name. */
export interface NamedRecords {
  has(name: string): boolean;
  get(name: string): unknown;
}

/** What every layer holds, and what the store reads from it. */
export interface LayersReading {
  /** By leaf: the same object in two readings where the records behind it are the same. */
  holdings: ReadonlyMap<string, { readonly lock: number }>;
  snapshot: Snapshot;
}

/** How a store's layers are read, for telling of changes to them. */
export interface LayersReader<R extends LayersReading> {
  /** The path of every leaf. */
  paths: readonly string[];
  /** Each layer's records as they are now, nearest first. */
  records(): readonly LayerCache[];
  current(): R;
  /** Reads `records`, keeping what `last` read from those still the same: `last` itself where all are. */
  read(records: readonly NamedRecords[], last: R): R;
  /** Reads `current` again after the parents changed, and `told` with it: the paths of the leaves whose value in
   *  `told` that changed. */
  refold(told: R): { reading: R; changed: string[] };
}

type Heard = Pick<Snapshot, 'held' | 'byPath' | 'auto' | 'unset'>;

/** `under`, with the records `moved` names as it has them; `undefined` is none. */
export const withRecords = (under: NamedRecords, moved: ReadonlyMap<string, unknown>): NamedRecords => ({
  has: (name) => (moved.has(name) ? moved.get(name) !== undefined : under.has(name)),
  get: (name) => (moved.has(name) ? moved.get(name) : under.get(name)),
});

/** Whether the current value of the leaf at `path` differs. */
export const readsApart = (a: Heard, b: Heard, path: string): boolean => !deepEqual(a.byPath.get(path), b.byPath.get(path));
const holdsApart = (a: Heard, b: Heard, path: string): boolean =>
  !deepEqual(a.held.get(path), b.held.get(path)) || a.auto.has(path) !== b.auto.has(path) || a.unset.has(path) !== b.unset.has(path);
/** Whether anything about the leaf at `path` differs: its current value, or what is held for any option. */
export const isApart = (a: Heard, b: Heard, path: string): boolean => readsApart(a, b, path) || holdsApart(a, b, path);

/** Which leaves the subscribers of a store of several layers hear of. */
export interface LayerNotices {
  /** The leaves subscribers hear of for `changes` to the layer at `layer`, each with who made the change. */
  told(changes: readonly RecordChange[], layer: number): Map<string, RecordChange['origin']>;
  /** Read again after the layer at `layer` was given another cache: the paths of the leaves whose current value that
   *  changed, and of those left untold until a notice of the old cache's, which is not awaited. */
  replaced(layer: number): string[];
  /** Read again after the parents changed: the paths of the leaves whose current value that changed. */
  reread(): string[];
}

/** What the layers that read one cache have in common, each perhaps through a view of its own. */
const noticesBehind = ({ notices }: LayerCache): object | undefined => notices?.relays ?? notices;

/** Build counterfactuals together for aliases of the same cache, through each layer's own view. */
function noticeViews(
  live: readonly LayerCache[], announcedRecords: readonly Map<string, unknown>[], layer: number,
  named: ReadonlyMap<string, RecordChange>, shared: boolean,
): { before: NamedRecords[]; after: NamedRecords[] } {
  const identity = shared ? noticesBehind(live[layer]!) : undefined;
  const before: NamedRecords[] = [];
  const after: NamedRecords[] = [];
  for (const [index, cache] of live.entries()) {
    if (index !== layer && (identity === undefined || noticesBehind(cache) !== identity)) {
      before.push(cache);
      after.push(cache);
      continue;
    }
    const own = announcedRecords[index]!;
    const previous = new Map<string, unknown>();
    const next = new Map<string, unknown>();
    for (const [name, change] of named) {
      const value = index === layer ? change.value : cache.get(name);
      previous.set(name, own.get(name));
      next.set(name, value);
      if (value === undefined) own.delete(name);
      else own.set(name, value);
    }
    before.push(withRecords(cache, previous));
    after.push(withRecords(cache, next));
  }
  return { before, after };
}

export function createLayerNotices<R extends LayersReading>({ paths, records, current, read, refold }: LayersReader<R>): LayerNotices {
  /** Each layer's records as its notices have told of them: behind the cache from a write until its notice comes. */
  const announcedRecords = records().map((layer) => new Map(layer.entries()));
  let announced = current();
  /** Each leaf as subscribers last heard of it. */
  let heard: Heard = announced.snapshot;
  /** The leaves a notice named and left untold, one still to come bearing on them too. */
  let owed = new Set<string>();

  /** Whether a notice still to come bears on a leaf: on its records, a lock over it, or a selector it is split by. */
  const pendingIn = (now: R) => (path: string): boolean => {
    const seen = new Set<string>();
    const walk = (at: string): boolean => {
      if (seen.has(at)) return false;
      seen.add(at);
      if (announced.holdings.get(at) !== now.holdings.get(at)) return true;
      for (const selector of now.snapshot.selectorsByPath.get(at) ?? []) if (walk(selector)) return true;
      return false;
    };
    return announced !== now && walk(path);
  };
  /** Every leaf, each as it is in what `of` answers for it. */
  const hearing = (of: (path: string) => Heard): Heard => {
    const out = { held: new Map<string, unknown>(), byPath: new Map<string, unknown>(), auto: new Set<string>(), unset: new Set<string>() };
    for (const path of paths) {
      const from = of(path);
      out.held.set(path, from.held.get(path));
      out.byPath.set(path, from.byPath.get(path));
      if (from.auto.has(path)) out.auto.add(path);
      if (from.unset.has(path)) out.unset.add(path);
    }
    return out;
  };

  /** The leaves to tell of for `changes` to one layer. Those of a cache put in its place are told of only where the current
   *  value changed, or where the notice they waited on will not come now. */
  const hear = (changes: readonly RecordChange[], layer: number, isReplaced: boolean): Map<string, RecordChange['origin']> => {
    const now = current();
    const named = new Map(changes.map((change) => [change.name, change]));
    const { before, after } = noticeViews(records(), announcedRecords, layer, named, !isReplaced);
    const beforeRead = read(before, announced);
    const afterRead = read(after, now);
    announced = read(announcedRecords, now);

    const { snapshot: beforeSnapshot } = beforeRead;
    const { snapshot: afterSnapshot } = afterRead;
    const out = new Map<string, RecordChange['origin']>();
    const origin = changes[0]?.origin ?? 'local';
    const isPending = pendingIn(now);
    const hasLocks = !isReplaced && named.has(LOCKS_RECORD);
    const lockMoved = (path: string): boolean => hasLocks && beforeRead.holdings.get(path)?.lock !== afterRead.holdings.get(path)?.lock;
    const isNamed = (path: string): boolean => named.has(path) || lockMoved(path);
    for (const [name, change] of named) if (now.holdings.has(name) && holdsApart(beforeSnapshot, afterSnapshot, name)) out.set(name, change.origin);
    for (const path of paths) {
      if (out.has(path)) continue;
      const isOwed = isNamed(path) || owed.has(path);
      // Two layers may each hide what the other changed. The last of them to be heard of tells of it.
      const isLate = !isPending(path) && (readsApart(heard, now.snapshot, path) || (isOwed && holdsApart(heard, now.snapshot, path)));
      // A lock changes what leaves of other names read.
      if (isLate || readsApart(beforeSnapshot, afterSnapshot, path) || (lockMoved(path) && holdsApart(beforeSnapshot, afterSnapshot, path))) out.set(path, origin);
    }
    reachSplit(out, beforeSnapshot, afterSnapshot);

    const last = heard;
    if (isReplaced) {
      for (const path of [...out.keys()]) {
        const wasOwed = owed.has(path) && !isPending(path) && holdsApart(last, now.snapshot, path);
        if (!wasOwed && !readsApart(last, now.snapshot, path)) out.delete(path);
      }
    }
    owed = new Set(paths.filter((path) => (isNamed(path) || owed.has(path)) && !out.has(path) && isPending(path)));
    heard = announced === now ? now.snapshot : hearing((path) => (out.has(path) || !isPending(path) ? now.snapshot : last));
    return out;
  };

  return {
    told: (changes, layer) => hear(changes, layer, false),
    replaced: (layer) => {
      const [own, next] = [announcedRecords[layer]!, records()[layer]!];
      const names = new Set([...own.keys(), ...[...next.entries()].map(([name]) => name)]);
      const changes = [...names].filter((name) => !Object.is(own.get(name), next.get(name))).map((name): RecordChange => ({ name, value: next.get(name), origin: 'local' }));
      // With none, a leaf may still be owed that waited on a notice of the old cache's.
      return [...hear(changes, layer, true).keys()];
    },
    reread: () => {
      const now = current();
      const was = announced;
      const isPending = pendingIn(now);
      const pending = new Set(paths.filter(isPending));
      // A write whose notice is still to come is left for that to tell of, so only the parents are new here.
      const { reading, changed } = refold(was);
      announced = reading;
      const last = heard;
      heard = pending.size === 0 ? announced.snapshot : hearing((path) =>
        (pending.has(path) && (readsApart(last, was.snapshot, path) || holdsApart(last, was.snapshot, path)) ? last : announced.snapshot));
      return changed;
    },
  };
}
