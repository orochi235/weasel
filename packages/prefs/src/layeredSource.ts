// How a store reads several layers: which caches they are, and the snapshots it
// takes of what they amount to.

import { createEmitter, createPart, deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import type { OwnedRecordCache, RecordChange } from '@weasel-js/storage';
import { isPrefScope, PREF_ELSE, type PrefLeaf, type PrefScope, repairPrefValue } from '@weasel-js/prefs-schema';
import { mapScopeValues, prefStoredDefault, selectionWeights } from '@weasel-js/prefs-schema/internal';
import { prefStartsAuto } from './autoReset';
import { FOLD_NOTHING, foldLayers } from './foldLayers';
import { type JoinedCache, joinLayers } from './joinedCache';
import { createLayerNotices, type LayerNotices, type LayersReading, type NamedRecords, withRecords } from './layerNotices';
import { canWriteTo, fitsPrefLeaf, type LayerCache, type LayerState, lockerOf, locksIn, mayHold, type PrefCacheLayers, type StoreCache, type StoreLayer, storeLayersOf } from './layers';
import { leafRecordOf, readableScope, repairMember, unescapeEmptyMember } from './leafRecord';
import { repairedOverridesOf, watchOverrideLists } from './repairedOverrides';
import { readSelectorsOf } from './selectors';
import { recordValue } from './stamp';
import { ignoredLocksWarning } from './storeWarnings';
import { autoHeldOf, type LeavesHeld, pinnedUnsetHeld, resolveHeld, type Snapshot, snapshotOf, type Snapshots, type SnapshotSource } from './snapshot';

/** A store's layers as it reads and writes them. */
export interface OpenedLayers {
  /** Every layer, nearest first, each with the cache it writes to: one list for good, whose entries `replace` changes. */
  layers: readonly StoreLayer[];
  /** What the store's reads go through: a lone layer's own cache, where every leaf may be held there. */
  cacheNow(): StoreCache;
  /** Whether that is a lone layer's own cache. */
  isPlain: boolean;
  /** The index of the layer a write goes to that nothing names another for; -1 where none can be written. */
  writes(): number;
  /** The layers whose records `cache`, or a detached copy of it, holds. */
  layersOf(cache: StoreCache): readonly StoreLayer[];
  /** Whether some layer may hold the leaf at `path`. */
  holds(path: string): boolean;
  /** Hear each change to a layer's cache with the layer's index, whichever cache it has by then. */
  subscribe(listener: (changes: RecordChange[], layer: number) => void): () => void;
  /** Whether a layer's cache has raised a notice the listener has still to hear. `undefined` for a lone layer whose cache
   *  doesn't count them. */
  isAwaited(): boolean | undefined;
  /** Every layer as storage has it: `layers`, but during a hold. */
  stored: readonly StoreLayer[];
  /** What the store's promises about storage go by: `cacheNow`, but during a hold. */
  storedNow(): StoreCache;
  /** Give the layer at `index` another source. Answers what puts back the one it had. During a hold `layers` has it once
   *  the hold ends. */
  replace(index: number, next: LayerState): () => void;
  /** Have every layer in `layers` read and written in a copy in memory, made of it as storage has it, until `release`. */
  hold(): void;
  /** Have `layers` be `stored` again. */
  release(): void;
  isHeld(): boolean;
}

/** The layers `given` names for a store over `leaves`. Warns of a leaf that may be held in none of them. */
export function openLayers(given: OwnedRecordCache | PrefCacheLayers, leaves: ReadonlyMap<string, PrefLeaf>): OpenedLayers {
  const { layers, writes: chosen } = storeLayersOf(given);
  // A store with no layer to write to when it opened writes to the first given storage, from then on.
  let writes = chosen;
  let storedWrites = chosen;
  const nowhere = new Set([...leaves].filter(([, leaf]) => !layers.some(({ name }) => mayHold(leaf, name))).map(([path]) => path));
  for (const path of nowhere) {
    console.warn(`[prefs] "${path}" may be held only in layers the store does not have (${leaves.get(path)!.layers!.join(', ')}), so it reads as its schema starts it`);
  }
  const isPlain = layers.length === 1 && !layers[0]!.readOnly && nowhere.size === 0;
  const stored = [...layers];
  const join = (each: readonly StoreLayer[], target: () => number) => (isPlain ? undefined : joinLayers(each, target, (layer, record) => mayHold(leaves.get(record), layer)));
  const [joined, joinedStored] = [join(layers, () => writes), join(stored, () => storedWrites)];
  let isHeld = false;
  const replacing = createEmitter<[index: number]>();
  /** The last notice of each layer's cache that was heard, by its number. */
  const heard: number[] = [];
  const read = (index: number, layer: StoreLayer): void => {
    layers[index] = layer;
    replacing.emit(index);
  };
  const put = (index: number, layer: StoreLayer, writesTo: number): void => {
    stored[index] = layer;
    storedWrites = writesTo;
    if (!isHeld) {
      writes = writesTo;
      read(index, layer);
    }
  };
  return {
    layers,
    cacheNow: () => joined ?? layers[0]!.cache,
    stored,
    storedNow: () => joinedStored ?? stored[0]!.cache,
    isPlain,
    writes: () => writes,
    layersOf: (cache) => ('layers' in cache ? (cache as JoinedCache).layers : [{ ...layers[0]!, cache: cache as LayerCache }]),
    holds: (path) => !nowhere.has(path),
    subscribe: (listener) => {
      const hear = (index: number): (() => void) => {
        const { cache } = layers[index]!;
        const { notices = { raised: 0, told: 0 } } = cache;
        // One being told now goes to those who were listening before.
        heard[index] = Math.min(notices.told + 1, notices.raised);
        return cache.subscribe((changes) => {
          heard[index] = notices.told + 1;
          listener(changes, index);
        });
      };
      const stops = layers.map((_, index) => hear(index));
      const stopMoving = replacing.subscribe((index) => {
        stops[index]!();
        stops[index] = hear(index);
      });
      return () => {
        stopMoving();
        stops.forEach((stop) => stop());
      };
    },
    isAwaited: () => (layers.length === 1 && !layers[0]!.cache.notices ? undefined
      : layers.some(({ cache: { notices } }, index) => notices !== undefined && notices.raised > Math.max(notices.told, heard[index] ?? 0))),
    replace: (index, { cache, readOnly, isEmpty, source, stop }) => {
      const [was, wroteTo] = [stored[index]!, storedWrites];
      const next = { ...was, cache, readOnly, isEmpty, source, stop };
      put(index, next, storedWrites < 0 && canWriteTo(next) ? index : storedWrites);
      return () => put(index, was, wroteTo);
    },
    hold: () => {
      isHeld = true;
      writes = storedWrites;
      stored.forEach((layer, index) => read(index, { ...layer, cache: layer.cache.detached() }));
    },
    release: () => {
      if (!isHeld) return;
      isHeld = false;
      writes = storedWrites;
      stored.forEach((layer, index) => read(index, layer));
    },
    isHeld: () => isHeld,
  };
}

/** What one layer holds for a leaf. */
export interface LayerHolding {
  /** The layer's place in the store, 0 the nearest. */
  index: number;
  record: unknown;
  /** `unset` too where the record fits the leaf nowhere. Pinned empty is a `value` of `undefined`. */
  is: 'unset' | 'auto' | 'value';
  value?: unknown;
}

/** Whether `held` holds a value at any depth. */
export const holdsValue = (held: unknown): boolean =>
  isPrefScope(held) ? Object.values(held.$in).some(holdsValue) || (Object.hasOwn(held, PREF_ELSE) && holdsValue(held[PREF_ELSE])) : held !== FOLD_NOTHING;

/** `left`, what is left of `from`, without each split that held a value and now holds none: {@link FOLD_NOTHING} where that is
 *  all of it. */
export function withoutEmptied(left: unknown, from: unknown): unknown {
  if (left === from || !isPrefScope(left) || !isPrefScope(from)) return left;
  const $in: Record<string, unknown> = {};
  for (const [option, member] of Object.entries(left.$in)) {
    const kept = withoutEmptied(member, getOwn(from.$in, option));
    if (kept !== FOLD_NOTHING) setOwn($in, option, kept);
  }
  const rest = Object.hasOwn(left, PREF_ELSE) ? withoutEmptied(left[PREF_ELSE], from[PREF_ELSE]) : FOLD_NOTHING;
  const out: PrefScope = { $by: left.$by, $in, ...(rest === FOLD_NOTHING ? {} : { [PREF_ELSE]: rest }) };
  return holdsValue(out) || !holdsValue(from) ? out : FOLD_NOTHING;
}

/** What `stored` holds for `leaf`, each value as `read` has it, with those it answers {@link FOLD_NOTHING} for left out, and
 *  every split that leaves with no value. A split stored holding none keeps its place. {@link FOLD_NOTHING} where nothing is
 *  left, or `stored` is split in a way no store can read. */
export function keptOf(source: SnapshotSource, leaf: PrefLeaf, stored: unknown, read: (value: unknown) => unknown): unknown {
  if (!isPrefScope(stored)) return read(stored);
  const readable = readableScope(source, leaf, stored);
  return withoutEmptied(readable === undefined ? FOLD_NOTHING : mapScopeValues(readable, read), stored);
}

/** What `stored` holds for `leaf`, repaired, with what does not fit it left out: {@link FOLD_NOTHING} where that is no value. */
export function fittingValue(source: SnapshotSource, leaf: PrefLeaf, stored: unknown): unknown {
  const scoped = isPrefScope(stored);
  const kept = keptOf(source, leaf, stored, (value) => {
    if (!fitsPrefLeaf(leaf, value, source.validators, scoped)) return FOLD_NOTHING;
    return scoped ? repairMember(leaf, value, source.validators) : repairPrefValue(leaf, unescapeEmptyMember(leaf, value), source.validators);
  });
  return holdsValue(kept) ? kept : FOLD_NOTHING;
}

function holdingOf(source: SnapshotSource, index: number, records: NamedRecords, path: string, leaf: PrefLeaf): LayerHolding {
  const record = records.get(path);
  const stored = leafRecordOf(source, leaf, record);
  if (stored.is === 'empty') return { index, record, is: 'value', value: undefined };
  if (stored.is !== 'value') return { index, record, is: stored.is };
  // Whole, since a split is dropped for holding no value only where it held one for an option no read reaches.
  const value = fittingValue(source, leaf, recordValue(record));
  return value === FOLD_NOTHING ? { index, record, is: 'unset' } : { index, record, is: 'value', value };
}

/** What every layer holds for one leaf: the same object while no record it was read from changes. */
interface LeafHoldings {
  /** One for each layer that may hold the leaf, nearest first. */
  all: readonly LayerHolding[];
  /** The nearest layer a read may ask: the farthest that locks the leaf, else 0. */
  lock: number;
  /** What the leaf reads from each layer on, by its index, once asked for. */
  reads: Map<number, LeafRead>;
}
type Holdings = ReadonlyMap<string, LeafHoldings>;
type LeafRead = Pick<LayerHolding, 'is' | 'value'>;

/** What every layer holds for each leaf, and the snapshot of it. */
interface Reading extends LayersReading {
  holdings: Holdings;
}

/** Reads what the records of each of `layers` hold for every leaf, keeping what the last reading it is handed found in records unchanged since.
 *  Warns once of each layer whose locks are ignored. */
function holdingsReader(source: SnapshotSource, layers: readonly StoreLayer[]): (records: readonly NamedRecords[], last: Holdings | undefined, changedScopes?: ReadonlySet<string>) => Holdings {
  const { leaves } = source;
  const indexes = new Map([...leaves].map(([path, leaf]) => [path, layers.flatMap(({ name }, i) => (mayHold(leaf, name) ? [i] : []))]));
  const warn = ignoredLocksWarning();
  const locksOf = (layer: StoreLayer, records: NamedRecords): readonly string[] => {
    if (layer.canLock) return locksIn(records);
    warn(layer, records);
    return [];
  };

  return (records, last, changedScopes) => {
    const locks = layers.map((layer, i) => locksOf(layer, records[i]!));
    return new Map([...leaves].map(([path, leaf]) => {
      const was = changedScopes?.has(path) ? undefined : last?.get(path);
      const holders = indexes.get(path)!;
      const all = holders.map((index, i) => {
        const held = was?.all[i];
        return held && Object.is(held.record, records[index]!.get(path)) ? held : holdingOf(source, index, records[index]!, path, leaf);
      });
      const lock = lockerOf(layers, path, leaf, (index) => locks[index]!);
      if (was && was.lock === lock && all.every((held, i) => held === was.all[i])) return [path, was];
      return [path, { all, lock, reads: new Map() }];
    }));
  };
}

/** `now` with the leaf at `path`, no selector, reading `read`, and no other leaf. */
function leafSnapshot(source: SnapshotSource, now: Snapshot, path: string, { is, value }: LeafRead): Snapshot {
  const leaf = source.leaves.get(path)!;
  const only = (holds: boolean): Set<string> => new Set(holds ? [path] : []);
  return {
    ...now,
    held: new Map([[path, value]]),
    byPath: new Map([[path, resolveHeld(source, leaf, value, selectionWeights(now.selection))]]),
    unset: only(is === 'unset'),
    auto: only(is === 'auto' || (is === 'unset' && prefStartsAuto(leaf))),
  };
}

/** Several layers as they were read at one moment. */
export interface LayersView {
  /** The snapshot read from the layer at `index` on: one object while nothing it reads changes. */
  from(index: number): Snapshot;
  /** What each layer that may hold the leaf at `path` holds, nearest first. */
  holdings(path: string): readonly LayerHolding[];
  /** Those of them with something to say that a read from the layer at `index` on asks. */
  asked(path: string, index: number): readonly LayerHolding[];
  /** The farthest layer that locks the leaf at `path`, or -1 when none does. */
  lock(path: string): number;
}

/** The snapshots of a store of several layers. */
export interface LayerSnapshots extends Snapshots, LayersView, Pick<LayerNotices, 'told' | 'replaced'> {
  /** What the leaf at `path` would read as with `record` in place of what the layer at `index` stores for it; `undefined` is no
   *  record. The view tells of no other leaf. */
  supposing(index: number, path: string, record: unknown): LayersView;
}

function layerLeafReader(source: SnapshotSource) {
  const unsetHeld = new Map<PrefLeaf, unknown>();
  const autoHeld = new Map<PrefLeaf, unknown>();
  const heldDefault = (leaf: PrefLeaf, isAuto: boolean): unknown => {
    const cache = isAuto ? autoHeld : unsetHeld;
    if (!cache.has(leaf)) cache.set(leaf, isAuto ? autoHeldOf(source, leaf) : pinnedUnsetHeld(source, leaf));
    return cache.get(leaf);
  };
  const readLeaf = (leaf: PrefLeaf, asked: readonly LayerHolding[]): LeafRead => {
    const [nearest] = asked;
    const isAuto = nearest ? nearest.is === 'auto' : prefStartsAuto(leaf);
    if (isAuto || !nearest) return { is: nearest ? 'auto' : 'unset', value: heldDefault(leaf, isAuto) };
    const values = asked.filter(({ is }) => is === 'value').map(({ value }) => value);
    return { is: 'value', value: foldLayers(values, heldDefault(leaf, false), repairedOverridesOf(leaf, source), source.chainOf, prefStoredDefault(leaf)) };
  };
  const invalidateDefaults = (paths: ReadonlySet<string>): void => {
    for (const path of paths) {
      const leaf = source.leaves.get(path)!;
      unsetHeld.delete(leaf);
      autoHeld.delete(leaf);
    }
  };
  return { readLeaf, invalidateDefaults };
}

/** The snapshots of the layers `layersNow` answers, whose joined cache is `source.cache`. It reads them at once, so the
 *  first change it hears of has something to be told apart from. */
export function createLayerSnapshots(source: SnapshotSource, layersNow: () => readonly StoreLayer[]): LayerSnapshots {
  const { leaves, cache } = source;
  const readHoldings = holdingsReader(source, layersNow());
  const changedLists = watchOverrideLists(leaves);
  const { readLeaf, invalidateDefaults } = layerLeafReader(source);

  const askedOf = ({ all, lock }: LeafHoldings, index: number): readonly LayerHolding[] =>
    all.filter((each) => each.index >= Math.max(index, lock) && each.is !== 'unset');
  const leavesFrom = (holdings: Holdings, index: number): LeavesHeld => {
    const held = new Map<string, unknown>();
    const unset = new Set<string>();
    const auto = new Set<string>();
    for (const [path, leaf] of leaves) {
      const holding = holdings.get(path)!;
      const start = Math.max(index, holding.lock);
      const read = holding.reads.get(start) ?? readLeaf(leaf, askedOf(holding, start));
      holding.reads.set(start, read);
      held.set(path, read.value);
      if (read.is === 'unset') unset.add(path);
      if (read.is === 'auto' || (read.is === 'unset' && prefStartsAuto(leaf))) auto.add(path);
    }
    return { held, unset, auto };
  };

  const read = (records: readonly NamedRecords[], last: Reading | undefined, changedScopes?: ReadonlySet<string>): Reading => {
    const holdings = readHoldings(records, last?.holdings, changedScopes);
    if (last && [...holdings].every(([path, held]) => held === last.holdings.get(path))) return last;
    return { holdings, snapshot: snapshotOf(source, leavesFrom(holdings, 0)) };
  };
  const records = (): readonly LayerCache[] => layersNow().map((layer) => layer.cache);
  let reading: Reading | undefined;
  let revision = -1;
  const current = (): Reading => {
    const changedScopes = changedLists();
    const at = cache.revision;
    if (reading && revision === at && !changedScopes) return reading;
    if (changedScopes) invalidateDefaults(changedScopes);
    reading = read(records(), reading, changedScopes);
    revision = at;
    return reading;
  };
  const viewsOf = createPart((_: Snapshot) => new Map<number, Snapshot>());

  const paths = [...leaves.keys()];
  const refold = (told: Reading): { reading: Reading; changed: string[] } => {
    const now = current();
    // Which options a proposal stops a layer's walk at turns on the parents, so nothing folded under the old ones stands.
    for (const { holdings } of [now, told]) for (const { reads } of holdings.values()) reads.clear();
    const again = ({ holdings, snapshot: last }: Reading): { reading: Reading; changed: string[] } => {
      const next = snapshotOf(source, leavesFrom(holdings, 0));
      const changed = paths.filter((path) => !deepEqual(last.byPath.get(path), next.byPath.get(path)));
      return { reading: { holdings, snapshot: changed.length > 0 ? next : { ...next, byPath: last.byPath, tree: last.tree } }, changed };
    };
    const refolded = again(now);
    reading = refolded.reading;
    return told === now ? refolded : again(told);
  };
  const supposingLeaf = (index: number, path: string, record: unknown): LayersView => {
    const leaf = leaves.get(path)!;
    const now = current();
    const was = now.holdings.get(path)!;
    const all = was.all.map((held) => (held.index === index ? holdingOf(source, index, new Map([[path, record]]), path, leaf) : held));
    const holding: LeafHoldings = { ...was, all, reads: new Map() };
    const views = viewOf(() => now);
    return {
      from: (from) => leafSnapshot(source, views.from(from), path, readLeaf(leaf, askedOf(holding, from))),
      holdings: () => all,
      asked: (_, from) => askedOf(holding, from),
      lock: () => holding.lock,
    };
  };
  const { told, replaced, reread } = createLayerNotices<Reading>({ paths, records, current, read, refold });

  const viewOf = (readingNow: () => Reading): LayersView => ({
    from: (index) => {
      const { holdings, snapshot: now } = readingNow();
      if (index === 0) return now;
      const views = viewsOf(now);
      let view = views.get(index);
      if (!view) views.set(index, (view = snapshotOf(source, leavesFrom(holdings, index), now)));
      return view;
    },
    holdings: (path) => readingNow().holdings.get(path)?.all ?? [],
    asked: (path, index) => {
      const held = readingNow().holdings.get(path);
      return held ? askedOf(held, index) : [];
    },
    lock: (path) => readingNow().holdings.get(path)?.lock ?? -1,
  });

  return {
    current: () => current().snapshot,
    told,
    replaced,
    reread,
    ...viewOf(current),
    supposing: (index, path, record) => {
      // Nothing is read under a leaf that is no selector, so only it is read again: a form asks this of every leaf.
      if (!readSelectorsOf(source).has(path)) return supposingLeaf(index, path, record);
      const supposed = read(records().map((each, i) => (i === index ? withRecords(each, new Map([[path, record]])) : each)), current());
      return viewOf(() => supposed);
    },
  };
}
