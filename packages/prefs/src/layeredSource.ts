// How a store reads several layers: their caches as the one it reads and
// writes through, and the snapshots it takes of what they amount to.

import { createPart, deepEqual, setOwn } from '@weasel-js/registry';
import type { OwnedRecordCache } from '@weasel-js/storage';
import { isPrefScope, LOCKS_RECORD, PREF_ELSE, type PrefLeaf, type PrefScope, repairPrefValue } from '@weasel-js/prefs-schema';
import { prefOverridesLookup, repairScope } from '@weasel-js/prefs-schema/internal';
import { prefStartsAuto } from './autoReset';
import { FOLD_NOTHING, foldLayers } from './foldLayers';
import { fitsPrefLeaf, isLockedBy, locksIn, mayHold, type PrefCacheLayers, type StoreCache, type StoreLayer, storeLayersOf } from './layers';
import { leafRecordOf } from './leafRecord';
import { repairedOverridesOf } from './repairedOverrides';
import { autoHeldOf, holdersOf, knownSelectorsOf, type LeafChange, type LeavesHeld, pinnedUnsetHeld, type Snapshot, snapshotOf, type Snapshots, type SnapshotSource } from './snapshot';

/** Every layer's cache as one. A name's record is that of the nearest layer that may hold it, and a write goes to one. */
interface JoinedCache extends StoreCache {
  readonly layers: readonly StoreLayer[];
  detached(): JoinedCache;
}

let revisions = 0;

function joinLayers(layers: readonly StoreLayer[], writes: number, holds: (layer: string, record: string) => boolean): JoinedCache {
  const caches = layers.map(({ cache }) => cache);
  const target = caches[writes];
  const nearest = (name: string): StoreCache | undefined => layers.find((layer) => holds(layer.name, name) && layer.cache.has(name))?.cache;
  let seen: readonly number[] = [];
  let revision = 0;
  let refused = false;
  const write = (name: string, make: (cache: StoreCache) => void): void => {
    if (target) make(target);
    else if (!refused) {
      refused = true;
      console.warn(`[prefs] every layer of the store is read-only; ignoring the write at "${name}"`);
    }
  };
  return {
    layers,
    get revision() {
      if (caches.some((cache, i) => cache.revision !== seen[i])) {
        seen = caches.map((cache) => cache.revision);
        revision = ++revisions;
      }
      return revision;
    },
    get writable() {
      return target?.writable ?? false;
    },
    has: (name) => nearest(name) !== undefined,
    get: (name) => nearest(name)?.get(name),
    entries: (namePrefix) => {
      const out = new Map<string, unknown>();
      for (const { name: layer, cache } of layers) {
        for (const [name, record] of cache.entries(namePrefix)) if (!out.has(name) && holds(layer, name)) out.set(name, record);
      }
      return [...out];
    },
    set: (name, value) => write(name, (cache) => cache.set(name, value)),
    delete: (name) => write(name, (cache) => cache.delete(name)),
    subscribe: (listener) => {
      const stops = caches.map((cache) => cache.subscribe(listener));
      return () => stops.forEach((stop) => stop());
    },
    read: async () => (await Promise.all(caches.map((cache) => cache.read()))).every(Boolean),
    whenRead: async () => void (await Promise.all(caches.map((cache) => cache.whenRead()))),
    flush: async () => (await Promise.all(caches.map((cache) => cache.flush()))).every(Boolean),
    close: async () => (await Promise.all(caches.map((cache) => cache.close()))).every(Boolean),
    detached: () => joinLayers(layers.map((layer) => ({ ...layer, cache: layer.cache.detached() })), writes, holds),
  };
}

/** A store's layers as it reads and writes them. */
export interface OpenedLayers {
  /** What the store's reads and writes go through: a lone layer's own cache, where every leaf may be held there. */
  cache: StoreCache;
  /** The layers whose records `cache`, or a detached copy of it, holds. */
  layersOf(cache: StoreCache): readonly StoreLayer[];
  /** Whether some layer may hold the leaf at `path`. */
  isHeld(path: string): boolean;
}

/** The layers `given` names for a store over `leaves`. Warns of a leaf that may be held in none of them. */
export function openLayers(given: OwnedRecordCache | PrefCacheLayers, leaves: ReadonlyMap<string, PrefLeaf>): OpenedLayers {
  const { layers, writes } = storeLayersOf(given);
  const nowhere = new Set([...leaves].filter(([, leaf]) => !layers.some(({ name }) => mayHold(leaf, name))).map(([path]) => path));
  for (const path of nowhere) {
    console.warn(`[prefs] "${path}" may be held only in layers the store does not have (${leaves.get(path)!.layers!.join(', ')}), so it reads as its schema starts it`);
  }
  const [only] = layers as [StoreLayer];
  const isPlain = layers.length === 1 && !only.readOnly && nowhere.size === 0;
  return {
    cache: isPlain ? only.cache : joinLayers(layers, writes, (layer, record) => mayHold(leaves.get(record), layer)),
    layersOf: (cache) => ('layers' in cache ? (cache as JoinedCache).layers : [{ ...only, cache }]),
    isHeld: (path) => !nowhere.has(path),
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

/** What `stored` holds for `leaf` with every value that does not fit it left out, and every split that empties:
 *  {@link FOLD_NOTHING} where no value is left. */
function fittingValue(source: SnapshotSource, leaf: PrefLeaf, stored: unknown): unknown {
  const repair = (value: unknown): unknown => (fitsPrefLeaf(leaf, value, source.validators) ? repairPrefValue(leaf, value, source.validators) : FOLD_NOTHING);
  if (!isPrefScope(stored)) return repair(stored);
  let kept = 0;
  let misfits = 0;
  const fitting = (value: unknown): unknown => {
    if (!isPrefScope(value)) {
      if (value === FOLD_NOTHING) misfits++;
      else kept++;
      return value;
    }
    const before = { kept, misfits };
    const $in: Record<string, unknown> = {};
    for (const [option, member] of Object.entries(value.$in)) {
      const left = fitting(member);
      if (left !== FOLD_NOTHING) setOwn($in, option, left);
    }
    const rest = Object.hasOwn(value, PREF_ELSE) ? fitting(value[PREF_ELSE]) : FOLD_NOTHING;
    if (kept === before.kept && misfits > before.misfits) return FOLD_NOTHING;
    const out: PrefScope = { $by: value.$by, $in };
    return rest === FOLD_NOTHING ? out : { ...out, [PREF_ELSE]: rest };
  };
  const read = fitting(repairScope(stored, knownSelectorsOf(source), (path) => holdersOf(source, path), repair, prefOverridesLookup(leaf)) ?? FOLD_NOTHING);
  return kept === 0 ? FOLD_NOTHING : read;
}

function holdingOf(source: SnapshotSource, index: number, cache: StoreCache, path: string, leaf: PrefLeaf): LayerHolding {
  const record = cache.get(path);
  const stored = leafRecordOf(cache, path, leaf);
  if (stored.is === 'empty') return { index, record, is: 'value', value: undefined };
  if (stored.is !== 'value') return { index, record, is: stored.is };
  const value = fittingValue(source, leaf, stored.value);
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

/** Reads what `layersNow` hold for every leaf, keeping what the last reading it is handed found in records unchanged since.
 *  Warns once of each layer whose locks are ignored. */
function holdingsReader(source: SnapshotSource, layersNow: () => readonly StoreLayer[]): (last: Holdings) => Holdings {
  const { leaves } = source;
  const indexes = new Map([...leaves].map(([path, leaf]) => [path, layersNow().flatMap(({ name }, i) => (mayHold(leaf, name) ? [i] : []))]));
  const warned = new Set<string>();
  const locksOf = ({ name, cache: records, canLock }: StoreLayer): readonly string[] => {
    if (canLock) return locksIn(records);
    if (records.has(LOCKS_RECORD) && !warned.has(name)) {
      warned.add(name);
      console.warn(`[prefs] the layer "${name}" holds locks and was not opened with \`canLock\`; ignoring them`);
    }
    return [];
  };

  return (last) => {
    const layers = layersNow();
    const locks = layers.map(locksOf);
    return new Map([...leaves].map(([path, leaf]) => {
      const was = last.get(path);
      const holders = indexes.get(path)!;
      const all = holders.map((index, i) => {
        const held = was?.all[i];
        return held && Object.is(held.record, layers[index]!.cache.get(path)) ? held : holdingOf(source, index, layers[index]!.cache, path, leaf);
      });
      const lock = holders.reduce((farthest, index) => (isLockedBy(locks[index]!, path) ? index : farthest), 0);
      if (was && was.lock === lock && all.every((held, i) => held === was.all[i])) return [path, was];
      return [path, { all, lock, reads: new Map() }];
    }));
  };
}

/** The snapshots of a store of several layers. */
export interface LayerSnapshots extends Snapshots {
  /** `current` read from the layer at `index` on: one object while `current` is. */
  from(index: number): Snapshot;
  /** What each layer that may hold the leaf at `path` holds, nearest first. */
  holdings(path: string): readonly LayerHolding[];
  /** Those of them with something to say that a read from the layer at `index` on asks. */
  asked(path: string, index: number): readonly LayerHolding[];
}

/** The snapshots of the layers `layersNow` answers, whose joined cache is `source.cache`. It reads them at once, so the
 *  first change it hears of has something to be told apart from. */
export function createLayerSnapshots(source: SnapshotSource, layersNow: () => readonly StoreLayer[]): LayerSnapshots {
  const { leaves, cache } = source;
  const readHoldings = holdingsReader(source, layersNow);
  const unsetHeld = createPart((leaf: PrefLeaf) => ({ value: pinnedUnsetHeld(source, leaf) }));
  const autoHeld = createPart((leaf: PrefLeaf) => ({ value: autoHeldOf(source, leaf) }));

  const askedOf = ({ all, lock }: LeafHoldings, index: number): readonly LayerHolding[] =>
    all.filter((each) => each.index >= Math.max(index, lock) && each.is !== 'unset');
  const readLeaf = (leaf: PrefLeaf, asked: readonly LayerHolding[]): LeafRead => {
    const [nearest] = asked;
    const isAuto = nearest ? nearest.is === 'auto' : prefStartsAuto(leaf);
    if (isAuto) return { is: nearest ? 'auto' : 'unset', value: autoHeld(leaf).value };
    if (!nearest) return { is: 'unset', value: unsetHeld(leaf).value };
    const values = asked.filter(({ is }) => is === 'value').map(({ value }) => value);
    return { is: 'value', value: foldLayers(values, unsetHeld(leaf).value, repairedOverridesOf(leaf, source.validators), source.chainOf, leaf.default) };
  };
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

  let holdings: Holdings = new Map();
  let snapshot: Snapshot | null = null;
  let revision = -1;
  const current = (): Snapshot => {
    if (snapshot && revision === cache.revision) return snapshot;
    const at = cache.revision;
    const next = readHoldings(holdings);
    const isSame = snapshot !== null && [...next].every(([path, held]) => held === holdings.get(path));
    holdings = next;
    if (!snapshot || !isSame) snapshot = snapshotOf(source, leavesFrom(holdings, 0));
    revision = at;
    return snapshot;
  };
  /** What subscribers have been told of: behind `current` from a write until its notice comes. */
  let announced = { snapshot: current(), holdings };
  const viewsOf = createPart((_: Snapshot) => new Map<number, Snapshot>());
  const differs = (a: ReadonlyMap<string, unknown>, b: ReadonlyMap<string, unknown>, path: string): boolean => !deepEqual(a.get(path), b.get(path));

  return {
    current,
    advance: () => {
      const now = current();
      const before = announced.snapshot;
      announced = { snapshot: now, holdings };
      return { before, now };
    },
    reread: () => {
      const before = { current: current(), announced: announced.snapshot };
      // Which options a proposal stops a layer's walk at turns on the parents, so nothing folded under the old ones stands.
      for (const held of [holdings, announced.holdings]) for (const { reads } of held.values()) reads.clear();
      const again = (from: Holdings, last: Snapshot): Snapshot => {
        const now = snapshotOf(source, leavesFrom(from, 0));
        return [...leaves.keys()].some((path) => differs(last.byPath, now.byPath, path)) ? now : { ...now, byPath: last.byPath, tree: last.tree };
      };
      snapshot = again(holdings, before.current);
      // A write whose notice is still to come is left for that to tell of, so only the parents are new here.
      announced = { ...announced, snapshot: announced.holdings === holdings ? snapshot : again(announced.holdings, before.announced) };
      return [...leaves.keys()].filter((path) => differs(before.announced.byPath, announced.snapshot.byPath, path));
    },
    told: (changes, before, now) => {
      const out = new Map<string, LeafChange>();
      for (const change of changes) {
        const { name } = change;
        const isSame = !leaves.has(name) || (!differs(before.held, now.held, name) && before.auto.has(name) === now.auto.has(name) && before.unset.has(name) === now.unset.has(name));
        if (!isSame) out.set(name, change);
      }
      // A lock changes what leaves of other names read.
      for (const name of leaves.keys()) if (!out.has(name) && differs(before.byPath, now.byPath, name)) out.set(name, { name, origin: changes[0]!.origin });
      return [...out.values()];
    },
    from: (index) => {
      const now = current();
      if (index === 0) return now;
      const views = viewsOf(now);
      let view = views.get(index);
      if (!view) views.set(index, (view = snapshotOf(source, leavesFrom(holdings, index), now)));
      return view;
    },
    holdings: (path) => {
      current();
      return holdings.get(path)?.all ?? [];
    },
    asked: (path, index) => {
      current();
      const held = holdings.get(path);
      return held ? askedOf(held, index) : [];
    },
  };
}
