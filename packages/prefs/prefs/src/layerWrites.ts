// Which layer of a store a write goes to, and when it is refused. What it then
// does to that layer's record is `storeWrites` and `storeResets`.

import { compositeKey, createWarnOnce, deepEqual } from '@weasel-js/registry';
import type { PrefLeaf, PrefSelection } from '@weasel-js/prefs-schema';
import { prefCanAuto } from './autoReset';
import type { LayerQueries, PrefReading } from './layerQueries';
import type { OpenedLayers } from './layeredSource';
import { canWriteTo, type LayerCache, leavesUnder, lockerOf, locksIn, mayHold, type PrefBlock, type StoreLayer } from './layers';
import { readValue } from './readAt';
import type { SnapshotSource } from './snapshot';
import { type LeafEdits, readAfterReset, type ResetRead } from './storeResets';
import type { LeafWrite } from './storeWrites';

/** What a store's writes are sent to its layers over. */
export interface LayerWritesSource {
  source: SnapshotSource;
  layered: LayerQueries;
  opened: Pick<OpenedLayers, 'layers' | 'writes'>;
  layersNow: () => readonly StoreLayer[];
  /** The edits of each layer, nearest first. */
  edits: readonly LeafEdits[];
  /** The records of each layer as it is by then: a closed store's own once it closes. */
  caches: readonly LayerCache[];
  /** Tells subscribers once of all a function writes. */
  batch: (write: () => void) => void;
  warnIfClosed: (path: string | undefined) => void;
  isClosed: () => boolean;
}

type InLayer = { layer?: string };

/** What a store writes, by path. */
export interface LayerWrites {
  set(path: string, value: unknown, write?: LeafWrite & InLayer): void;
  /** `set` for a value a hold sets, at the options `at` names: in the layer an ordinary write goes to where that would be
   *  read, else in the nearest whose value hides it, whatever would refuse a write there. */
  hold(path: string, value: unknown, at: PrefSelection): void;
  setAuto(path: string, next: boolean, write?: InLayer): void;
  reset(path?: string, write?: LeafWrite & InLayer): void;
  isAtReset(path?: string, read?: ResetRead): boolean;
  resetReading(path: string, read?: ResetRead): PrefReading;
  blocked(path: string, read?: InLayer): PrefBlock | undefined;
}

const reasonFor = (block: PrefBlock, layer: string): string => {
  switch (block.why) {
    case 'locked': return `the layer "${block.by}" locks it`;
    case 'layer': return `it may not be held in the layer "${layer}"`;
    case 'readOnly': return layer === '' ? 'every layer of the store is read-only' : `the layer "${layer}" is read-only`;
    case 'empty': return `the layer "${layer}" has no storage`;
  }
};

/** Which layer a write to a leaf goes to, and why it would be refused there. */
function layerChoice({ layers, writes }: LayerWritesSource['opened'], layersNow: () => readonly StoreLayer[]) {
  const indexOf = (name: string): number => layers.findIndex((layer) => layer.name === name);

  /** The index of the layer a write to `leaf` goes to, whether or not it takes it; -1 for none. */
  const targetOf = (leaf: PrefLeaf, layer: string | undefined): number => {
    if (layer !== undefined) return indexOf(layer);
    const listed = leaf.layers?.map(indexOf).filter((index) => index >= 0) ?? [];
    const own = listed.find((index) => canWriteTo(layers[index]!)) ?? listed.find((index) => layers[index]!.isEmpty);
    return own ?? (layers.length === 1 ? 0 : writes());
  };
  const blockOf = (path: string, leaf: PrefLeaf, layer: string | undefined): PrefBlock | undefined => {
    const index = targetOf(leaf, layer);
    if (index < 0) return { why: layer === undefined ? 'readOnly' : 'layer' };
    const { name, readOnly, isEmpty } = layers[index]!;
    if (!mayHold(leaf, name)) return { why: 'layer' };
    if (isEmpty) return { why: 'empty' };
    if (readOnly) return { why: 'readOnly' };
    if (layers.length === 1) return undefined;
    const now = layersNow();
    const locker = lockerOf(now, path, leaf, (i) => (now[i]!.canLock ? locksIn(now[i]!.cache) : []));
    return locker < 0 || locker === index ? undefined : { why: 'locked', by: layers[locker]!.name };
  };
  return { indexOf, targetOf, blockOf };
}

type Reset = NonNullable<ReturnType<ReturnType<LeafEdits['resets']>>>;

/** Stores what resets leave in the source the layer at `index` has now, for good: whoever hears of one may replace it, or
 *  begin or end a hold, before the next. A closed store's go to its own copy. */
function storesIn(layers: readonly StoreLayer[], caches: readonly LayerCache[], index: number, isClosed: () => boolean): (path: string, reset: Reset) => void {
  const began = layers[index]!.cache;
  return (path, reset) => {
    const cache = isClosed() ? caches[index]! : began;
    if (reset.edit === undefined) {
      cache.delete(path);
      return;
    }
    const current = cache.get(path);
    let { record } = reset;
    if (!Object.is(current, reset.was)) {
      try {
        record = reset.made(current);
      } catch (error) {
        console.error(`[prefs] could not reset "${path}" after its record changed`, error);
        return;
      }
    }
    cache.edit(path, record, reset.edit);
  };
}

/** The {@link LayerWrites} of a store. */
export function layerWrites({ source, layered, opened, layersNow, edits, caches, batch, warnIfClosed, isClosed }: LayerWritesSource): LayerWrites {
  const { leaves } = source;
  const { layers } = opened;
  const { indexOf, targetOf, blockOf } = layerChoice(opened, layersNow);

  const warned = new Set<string>();
  const warnOnce = (key: readonly string[], text: string): void => {
    const known = compositeKey(key);
    if (warned.has(known)) return;
    warned.add(known);
    console.warn(`[prefs] ${text}`);
  };
  const warnMissing = createWarnOnce();
  const isLacking = (layer: string | undefined): boolean => layer !== undefined && indexOf(layer) < 0;
  const warnOfLacking = (path: string, layer: string): void =>
    warnMissing(`[prefs] a write at "${path}" names the layer "${layer}", which the store does not have (${layers.map(({ name }) => name).join(', ')}); ignoring it`, compositeKey([path, layer]));
  /** Whether a write to the leaf is refused, warning if so. */
  const refuses = (path: string, leaf: PrefLeaf, layer: string | undefined): boolean => {
    const block = blockOf(path, leaf, layer);
    if (!block) return false;
    if (isLacking(layer)) warnOfLacking(path, layer!);
    else {
      const name = layers[targetOf(leaf, layer)]?.name ?? '';
      warnOnce(['refused', path, name, block.why], `ignoring a write at "${path}": ${reasonFor(block, name)}`);
    }
    return true;
  };

  /** Warns of a write to the leaf in the layer at `index`, which nothing named, that a nearer one hides. */
  const warnIfHidden = (path: string, index: number, at: PrefSelection | undefined): void => {
    const key = ['hidden', path];
    if (index <= 0 || warned.has(compositeKey(key))) return;
    const [read, own] = [layered.from(undefined), layered.from(layers[index]!.name)];
    const isAutoHidden = read.auto.has(path) !== own.auto.has(path);
    const by = isAutoHidden ? layered.nearest(path) : layered.origin(path, { at }).layer;
    if (by === undefined || indexOf(by) >= index) return;
    if (!isAutoHidden && deepEqual(readValue(source, read, path, { at }), readValue(source, own, path, { at }))) return;
    const why = !isAutoHidden ? 'holds a value there' : read.auto.has(path) ? 'marks the leaf auto' : 'pins the leaf, so it is not auto';
    warnOnce(key, `a write at "${path}" went to the layer "${layers[index]!.name}", and is not read: the nearer layer "${by}" ${why}`);
  };

  return {
    set: (path, value, write) => {
      warnIfClosed(path);
      const leaf = leaves.get(path);
      if (!leaf) {
        console.warn(`[prefs] no leaf at "${path}"; ignoring the write`);
        return;
      }
      if (refuses(path, leaf, write?.layer)) return;
      const index = targetOf(leaf, write?.layer);
      edits[index]!.set(path, leaf, value, write);
      if (write?.layer === undefined) warnIfHidden(path, index, write?.at);
    },
    hold: (path, value, at) => {
      const leaf = leaves.get(path)!;
      edits[layered.readsFrom(path, targetOf(leaf, undefined))]?.set(path, leaf, value, { at });
    },
    setAuto: (path, next, write) => {
      warnIfClosed(path);
      const leaf = leaves.get(path);
      if (!leaf || !prefCanAuto(leaf)) {
        console.warn(`[prefs] "${path}" cannot be auto; ignoring the write`);
        return;
      }
      if (refuses(path, leaf, write?.layer)) return;
      const index = targetOf(leaf, write?.layer);
      edits[index]!.setAuto(path, leaf, next);
      if (write?.layer === undefined) warnIfHidden(path, index, undefined);
    },
    reset: (path, write) => {
      warnIfClosed(path);
      const under = leavesUnder(leaves.keys(), path);
      if (path !== undefined && under.length === 0) console.warn(`[prefs] no leaf at or under "${path}"; ignoring the reset`);
      const layer = write?.layer;
      const leaf = path === undefined ? undefined : leaves.get(path);
      if (leaf) {
        if (refuses(path!, leaf, layer)) return;
      } else if (isLacking(layer)) {
        warnOfLacking(path ?? '', layer!);
        return;
      }
      const made = new Map<number, { after: ReturnType<LeafEdits['resets']>; store: ReturnType<typeof storesIn> }>();
      // Settled for every leaf before any is written: the check of a kind the app registered may throw.
      const changes = under.flatMap((p) => {
        const each = leaves.get(p)!;
        if (!leaf && blockOf(p, each, layer)) return [];
        const index = targetOf(each, layer);
        if (!made.has(index)) made.set(index, { after: edits[index]!.resets(write?.at, write?.cascade), store: storesIn(layers, caches, index, isClosed) });
        const { after, store } = made.get(index)!;
        const left = after(p, each);
        return left ? [() => store(p, left)] : [];
      });
      const change = (): void => changes.forEach((each) => each());
      if (write?.at || edits.length > 1) batch(change);
      else change();
    },
    isAtReset: (path, read) => {
      const made = new Map<number, ReturnType<LeafEdits['areAtReset']>>();
      return leavesUnder(leaves.keys(), path).every((p) => {
        const leaf = leaves.get(p)!;
        if (blockOf(p, leaf, read?.layer)) return true;
        const index = targetOf(leaf, read?.layer);
        if (!made.has(index)) made.set(index, edits[index]!.areAtReset(read?.at, read?.cascade));
        return made.get(index)!(p, leaf);
      });
    },
    resetReading: (path, read) => {
      const leaf = leaves.get(path);
      if (!leaf || blockOf(path, leaf, read?.layer)) return layered.reading(path, readAfterReset(read));
      return edits[targetOf(leaf, read?.layer)]!.resetReading(path, leaf, read);
    },
    blocked: (path, read) => {
      const leaf = leaves.get(path);
      return leaf && blockOf(path, leaf, read?.layer);
    },
  };
}
