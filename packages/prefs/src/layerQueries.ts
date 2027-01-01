// What a store answers about its layers: which one a value came from, which
// hold one, and what each may do. For a store with one layer too.

import { getOwn, setOwn } from '@weasel-js/registry';
import { isPrefScope, PREF_ELSE, type PrefChainOf, type PrefOverridesLookup, type PrefSelection } from '@weasel-js/prefs-schema';
import { prefScopeSupplier } from '@weasel-js/prefs-schema/internal';
import { FOLD_NOTHING, layerStep } from './foldLayers';
import type { LayerSnapshots, LayersView } from './layeredSource';
import { leafRecordOf } from './leafRecord';
import { locksIn, type PrefLayerInfo, type StoreLayer } from './layers';
import { readValue } from './readAt';
import { repairedOverridesOf } from './repairedOverrides';
import { fillOrigin, originOf, overridesBelow, type PrefOrigin, type Read, scopeGivenBy, selectionOf } from './scopeQueries';
import type { Snapshot, Snapshots, SnapshotSource } from './snapshot';

/** An option a walk ended at, of a selector it met: `PREF_ELSE` for the shared value. */
type Met = readonly [selector: string, option: string];

/** What asking each layer in turn answers. */
interface LayersAnswer {
  /** Which of those asked answered; -1 for the schema, or for nothing at all. */
  index: number;
  value: unknown;
  /** The option each selector was read at on the way to the answer, in the layer that gave it. Empty for the schema's. */
  at: Record<string, string>;
  /** For each selector met by any of those asked up to the answer, the nearest option a walk ended at. */
  reached: Record<string, string>;
}

/** Of the options several walks ended at for one selector, the one nearest the option asked for. */
function nearestOf(met: readonly Met[], selection: PrefSelection, chainOf: PrefChainOf | undefined): Record<string, string> {
  const at: Record<string, string> = {};
  for (const [by, option] of met) {
    const held = getOwn(at, by);
    const chain = held !== undefined && held !== PREF_ELSE && option !== PREF_ELSE && chainOf ? chainOf(by, getOwn(selection, by)!) : undefined;
    if (held === undefined || held === PREF_ELSE || (chain && chain.indexOf(option) < chain.indexOf(held))) setOwn(at, by, option);
  }
  return at;
}

/** Asks each of `held` in turn, nearest first, for the value under `selection`, and then `schema`, what the schema splits
 *  the pref into. The plain reading that `foldLayers` makes one value of, keeping who answered. */
export function askLayers(
  held: readonly unknown[], schema: unknown, selection: PrefSelection, overridesOf: PrefOverridesLookup, chainOf: PrefChainOf | undefined,
): LayersAnswer {
  const given: Met[] = [];
  let last = schema;
  while (isPrefScope(last)) {
    const { option, value } = prefScopeSupplier(last, getOwn(selection, last.$by), overridesOf, chainOf);
    given.push([last.$by, option]);
    last = value;
  }
  const met: Met[] = [];
  for (const [index, layer] of held.entries()) {
    const walk: Met[] = [];
    let value = layer;
    while (isPrefScope(value)) {
      const by = value.$by;
      const step = layerStep(value, getOwn(selection, by), (id) => given.some(([selector, option]) => selector === by && option === id), overridesOf, chainOf);
      walk.push([by, step.option]);
      // The schema proposes a value there only on the way it took to come to it.
      if (step.stoppedBy === 'schema') walk.push(...given.slice(0, given.findIndex(([selector]) => selector === by)));
      value = step.value;
    }
    met.unshift(...walk);
    if (value !== FOLD_NOTHING) return { index, value, at: Object.fromEntries(walk), reached: nearestOf(met, selection, chainOf) };
  }
  return { index: -1, value: last, at: {}, reached: nearestOf([...given, ...met], selection, chainOf) };
}

export type LayerRead = Read & { layer?: string };

/** What a leaf reads, and where from. */
export interface PrefReading {
  value: unknown;
  origin: PrefOrigin;
}

/** What a store answers that turns on its layers. */
export interface LayerQueries {
  /** The snapshot a read naming `layer` is made from. One the store lacks reads as if none were named, with a warning. */
  from(layer: string | undefined): Snapshot;
  origin(path: string, read?: LayerRead): PrefOrigin;
  /** What `get` and `origin` answer, or would were a store of several layers as `view` has them. */
  reading(path: string, read?: LayerRead, view?: LayersView): PrefReading;
  overrides(path: string, selector: string, read?: LayerRead): readonly string[];
  holding(path: string, read?: Read): readonly string[];
  /** The nearest layer with anything stored for the leaf, which decides whether it is auto. Those a lock hides are left out. */
  nearest(path: string): string | undefined;
  /** The index of the layer to write the leaf in for the write to be read, whatever the options: the one at `index`, unless
   *  a nearer one holds something for the leaf, a lock hides it, or it may not hold it. -1 where none may. */
  readsFrom(path: string, index: number): number;
  /** Whether anything is stored for the leaf, or the record, at `path`: in `layer` alone, given one. */
  isSet(path: string, layer?: string): boolean;
  layers(): readonly PrefLayerInfo[];
}

/** The {@link LayerQueries} of a store over `source`. `layersNow` answers its layers, nearest first. */
export function layerQueries(source: SnapshotSource, snapshots: Snapshots | LayerSnapshots, layersNow: () => readonly StoreLayer[]): LayerQueries {
  const { leaves, cache, chainOf } = source;
  const several = 'from' in snapshots ? snapshots : undefined;
  const names = layersNow().map(({ name }) => name);
  const warned = new Set<string>();
  const indexOf = (layer: string | undefined): number => {
    const index = layer === undefined ? 0 : names.indexOf(layer);
    if (index >= 0) return index;
    if (!warned.has(layer!)) {
      warned.add(layer!);
      console.warn(`[prefs] a read names the layer "${layer}", which the store does not have (${names.join(', ')}); reading them all`);
    }
    return 0;
  };
  const from = (layer: string | undefined, view: LayersView | undefined = several): Snapshot => {
    const index = indexOf(layer);
    return view ? view.from(index) : snapshots.current();
  };
  const origin = (path: string, read?: LayerRead, view: LayersView | undefined = several): PrefOrigin => {
    const now = from(read?.layer, view);
    const leaf = leaves.get(path);
    const folded = originOf(source, now, path, read);
    if (!view || !leaf) return folded;
    const asked = view.asked(path, indexOf(read?.layer));
    if (now.auto.has(path)) return { ...folded, ...(asked[0] ? { layer: names[asked[0].index]! } : {}) };
    const values = asked.filter(({ is }) => is === 'value');
    const { index, value, at } = askLayers(values.map((held) => held.value), scopeGivenBy(source, leaf), selectionOf(source, now, read), repairedOverridesOf(leaf, source.validators), chainOf);
    // Read at the option the schema gave it for, a layer asked before the schema could answer.
    if (index < 0) return { from: value === FOLD_NOTHING ? 'default' : 'proposed', at: folded.at };
    fillOrigin(source, path, leaf, read, at);
    return { from: 'value', at, layer: names[values[index]!.index]! };
  };

  return {
    from: (layer) => from(layer),
    origin: (path, read) => origin(path, read),
    reading: (path, read, view) => ({ value: readValue(source, from(read?.layer, view), path, read), origin: origin(path, read, view) }),
    overrides: (path, selector, read) => {
      const now = from(read?.layer);
      const options = overridesBelow(source, now, path, selector, read);
      if (!several || options.length === 0) return options;
      const leaf = leaves.get(path)!;
      const values = several.asked(path, indexOf(read?.layer)).filter(({ is }) => is === 'value').map(({ value }) => value);
      const selection = selectionOf(source, now, read);
      const answers = options.map((option) => ({ option, ...askLayers(values, scopeGivenBy(source, leaf), { ...selection, [selector]: option }, repairedOverridesOf(leaf, source.validators), chainOf) }));
      const own = answers.filter(({ option, reached }) => getOwn(reached, selector) === option);
      return [...own.filter(({ index }) => index >= 0), ...own.filter(({ index }) => index < 0)].map(({ option }) => option);
    },
    holding: (path, read) => {
      const leaf = leaves.get(path);
      if (!leaf) return [];
      const now = snapshots.current();
      const selection = selectionOf(source, now, read);
      const answers = (value: unknown, schema: unknown): boolean =>
        askLayers([value], schema, selection, repairedOverridesOf(leaf, source.validators), chainOf).index === 0;
      if (several) {
        return several.holdings(path).filter(({ is, value }) => is === 'auto' || (is === 'value' && answers(value, scopeGivenBy(source, leaf)))).map(({ index }) => names[index]!);
      }
      const { is } = leafRecordOf(source, leaf, cache.get(path));
      // One layer's record holds what the schema proposes from its first write, so nothing else stops its walk.
      return is === 'unset' || (is === 'value' && !answers(now.held.get(path), FOLD_NOTHING)) ? [] : [names[0]!];
    },
    nearest: (path) => {
      const held = several?.asked(path, 0)[0];
      return held && names[held.index];
    },
    readsFrom: (path, index) => {
      if (!several) return 0;
      const locker = several.lock(path);
      if (locker >= 0) return locker;
      const asked = several.holdings(path);
      const first = asked.find(({ is }) => is !== 'unset');
      const isRead = asked.some((held) => held.index === index) && (!first || index <= first.index);
      return isRead ? index : (first ?? asked[0])?.index ?? -1;
    },
    isSet: (path, layer) => {
      const index = indexOf(layer);
      // One the store lacks was warned of, and reads as if none were named.
      const isOne = several && layer !== undefined && names[index] === layer;
      if (!leaves.has(path)) return isOne ? layersNow()[index]!.cache.has(path) : cache.has(path);
      if (!isOne) return !snapshots.current().unset.has(path);
      return several.holdings(path).some((held) => held.index === index && held.is !== 'unset');
    },
    layers: () => layersNow().map(({ name, label, cache: records, readOnly, canLock }) =>
      ({ name, label, writable: !readOnly && records.writable, locks: canLock ? locksIn(records) : [] })),
  };
}
