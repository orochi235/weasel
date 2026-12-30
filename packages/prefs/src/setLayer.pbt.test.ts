/**
 * Property test of `setLayer`: the layers of a store of three, or of one, given storage, fixed values, and nothing in random
 * turns, some sharing storage, with writes and locks between, in batches, and from inside the first of several subscribers as
 * it hears one notice after another. What a store says at the end is what one opened over the same sources says, a lone write is
 * told of as in a store just opened, and what each subscriber last heard of a leaf is what the store reads, one that came
 * partway through too. What is left of a reset leaves a source given partway alone. What a replacement told of is not told
 * again by a notice raised before it, and a notice raised by no change names only leaves some subscriber last heard of as
 * something else.
 */
import * as fc from 'fast-check';
import { deepEqual } from '@weasel-js/registry';
import { afterEach, expect, it, vi } from 'vitest';
import { PREF_ELSE, type PrefGroup } from '@weasel-js/prefs-schema';
import { runs, tally, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import type { LayerCache, PrefLayerSource, StoreLayer } from './layers';
import { openPrefsSync } from './open';
import { settle, testStorage } from './openLayers.fixture';
import { stampRecord } from './stamp';
import type { PrefChange, PrefsStore } from './store';
import { group, MODE, MODES, number, WHERE } from './store.notices.fixture';

const schema = group({ mode: MODE, n: number({ scopes: [{ selector: 'where' }, { selector: 'mode' }] }), m: number(), here: number({ layers: ['l0', 'l1'] }) });
const PATHS = Object.keys(schema.children);
const WHERES = ['ui', 'ui/a', 'core'];
const NAMES = ['l0', 'l1', 'l2'];
const POOL = 3;

const small = fc.nat(3);
const records = fc.record({
  mode: fc.constantFrom(...MODES),
  n: fc.oneof(small, fc.tuple(small, small).map(([dark, light]) => ({ $by: 'mode', $in: { dark, light } })), fc.tuple(fc.constantFrom(...WHERES), small, small).map(([id, value, rest]) => ({ $by: 'where', $in: { [id]: value }, [PREF_ELSE]: rest }))),
  m: small,
  here: small,
}, { requiredKeys: [] });
const locks = fc.oneof({ weight: 3, arbitrary: fc.constant<string[]>([]) }, { weight: 1, arbitrary: fc.subarray(['n', 'mode', 'm']) });

/** A source, its storage by its place in the pool. */
type Source = { at: number; readOnly: boolean } | { values: Record<string, unknown>; locks: string[] } | undefined;
/** The source a layer has already. */
const SAME = 'same';
const source: fc.Arbitrary<Source | typeof SAME> = fc.oneof(
  { weight: 1, arbitrary: fc.constant(SAME) },
  { weight: 5, arbitrary: fc.record({ at: fc.nat(POOL - 1), readOnly: fc.nat(3).map((n) => n === 0) }) },
  { weight: 2, arbitrary: fc.record({ values: records, locks }) },
  { weight: 1, arbitrary: fc.constant(undefined) },
);
const layer = fc.constantFrom(...NAMES);
const act = fc.oneof(
  { weight: 3, arbitrary: fc.record({ do: fc.constant('replace' as const), layer, source }) },
  { weight: 3, arbitrary: fc.record({ do: fc.constant('set' as const), layer, path: fc.constantFrom('n', 'm', 'here'), value: small, where: fc.option(fc.constantFrom(...WHERES), { nil: undefined }) }) },
  { weight: 3, arbitrary: fc.record({ do: fc.constant('mode' as const), layer, value: fc.constantFrom(...MODES) }) },
  { weight: 1, arbitrary: fc.record({ do: fc.constant('reset' as const), layer }) },
  { weight: 1, arbitrary: fc.record({ do: fc.constantFrom('lock' as const, 'unlock' as const), layer, path: fc.constantFrom('n', 'mode', 'm') }) },
);
type Act = typeof act extends fc.Arbitrary<infer T> ? T : never;
/** What the first subscriber does on hearing one notice; `join` adds another. */
const inside = fc.array(fc.oneof({ weight: 12, arbitrary: act }, { weight: 1, arbitrary: fc.constant({ do: 'join' as const }) }), { maxLength: 4 });
const step = fc.record({ acts: fc.array(act, { minLength: 1, maxLength: 3 }), isBatch: fc.boolean(), nested: fc.oneof(fc.constant([]), fc.tuple(inside), fc.array(inside, { minLength: 2, maxLength: 3 })) });

/** Which storage of the pool a source is over; -1 for none. */
const storageAt = (given: Source): number => (given && 'at' in given ? given.at : -1);

type Storages = readonly ReturnType<typeof testStorage>[];
const sourceOf = (given: Source, pool: Storages): PrefLayerSource | undefined =>
  (given && 'at' in given ? { storage: pool[given.at]!.storage, readOnly: given.readOnly } : given);

function run(store: PrefsStore<PrefGroup>, each: Exclude<Act, { do: 'replace' }>): void {
  if (each.do === 'set') store.set(each.path, each.value, { layer: each.layer, ...(each.path === 'n' && each.where !== undefined ? { at: { where: each.where } } : {}) });
  else if (each.do === 'mode') store.set('mode', each.value, { layer: each.layer });
  else if (each.do === 'reset') store.reset(undefined, { layer: each.layer });
  else store[each.do](each.path, { layer: each.layer });
}

const valuesOf = (store: PrefsStore<PrefGroup>): unknown[] => PATHS.map((path) => store.get(path));
/** Everything a store says, but where a write that names no layer goes. */
const all = (store: PrefsStore<PrefGroup>): unknown => ({
  layers: store.layers(),
  leaves: PATHS.map((path) => [undefined, ...store.layers().map(({ name }) => name)].map((name) => [
    store.get(path, { layer: name }), store.origin(path, { layer: name }), store.scope(path, { layer: name }), name && store.isSet(path, { layer: name }),
    ...(path === 'n' ? [...WHERES, PREF_ELSE].flatMap((where) => MODES.map((mode) => store.get(path, { at: { where, mode }, layer: name }))) : []),
  ])),
});

/** What one notice was raised for: a replacement, or a change to a cache made before one or since. */
interface Raised {
  isReplacement: boolean;
  /** Of a change made before the last replacement, the leaves that told of and that say what they did then. */
  known: ReadonlySet<string>;
}
/** Hears of each notice the store watched raises, as it does, in the order subscribers hear them. */
const watch = vi.hoisted((): { replaced?: (paths: readonly string[], layers: readonly StoreLayer[]) => void; changed?: (layer: StoreLayer) => void; batch?: () => () => void } => ({}));
vi.mock('./storeTelling', async (original) => {
  const real = await original<typeof import('./storeTelling')>();
  return {
    ...real,
    createStoreTelling: (layers: Parameters<typeof real.createStoreTelling>[0], ...rest: Tail<Parameters<typeof real.createStoreTelling>>) => {
      const telling = real.createStoreTelling({
        ...layers,
        subscribe: (listener) => layers.subscribe((changes, layer) => {
          if (changes.length > 0) watch.changed?.(layers.layers[layer]!);
          listener(changes, layer);
        }),
      }, ...rest);
      return {
        ...telling,
        batch: <T>(write: () => T): T => telling.batch(() => {
          const end = watch.batch?.();
          try {
            return write();
          } finally {
            end?.();
          }
        }),
        tellReplaced: (...given: Parameters<typeof telling.tellReplaced>) => {
          watch.replaced?.(given[0], layers.layers);
          telling.tellReplaced(...given);
        },
      };
    },
  };
});
type Tail<T extends unknown[]> = T extends [unknown, ...infer R] ? R : never;

const stopWatching = (): void => { watch.replaced = watch.changed = watch.batch = undefined; };

const SUBSCRIBERS = 3;
const opened = (now: readonly Source[], pool: Storages, writes: string | undefined): PrefsStore<PrefGroup> => openPrefsSync(schema, {
  layers: now.map((each, i) => ({ name: NAMES[i]!, canLock: true, ...(sourceOf(each, pool) ?? { values: {} }) })), writes, lineage: WHERE,
}) as PrefsStore<PrefGroup>;
const writesOf = (now: readonly Source[]): string | undefined => NAMES.find((_, i) => { const each = now[i]; return each && 'at' in each && !each.readOnly; });

/** The leaves each notice of `act` names, in a store just opened over copies of what `pool` stores. */
async function freshly(now: readonly Source[], pool: Storages, act: Exclude<Act, { do: 'replace' }>): Promise<string[][]> {
  const store = opened(now, pool.map(({ backing }) => testStorage(structuredClone(Object.fromEntries(backing)))), writesOf(now));
  const notices: string[][] = [];
  store.subscribe((changes) => notices.push(changes.map(({ path }) => path).sort()));
  run(store, act);
  await store.close();
  return notices;
}

afterEach(() => {
  stopWatching();
  vi.restoreAllMocks();
});

it('a store whose layers were replaced reads as one opened over what they are now, and tells of what that changed', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const t = tally();
  await fc.assert(fc.asyncProperty(fc.array(records, { minLength: POOL, maxLength: POOL }), fc.oneof({ weight: 3, arbitrary: fc.constant(NAMES.length) }, { weight: 1, arbitrary: fc.constant(1) }), fc.array(step, { minLength: 1, maxLength: 6 }), async (held, layerCount, steps) => {
    // Stamped, or opening one to write to it would write to it first.
    const pool = held.map((each) => testStorage(Object.fromEntries(Object.entries(each).map(([name, value]) => [name, stampRecord(value, 0)]))));
    const now = Array.from({ length: layerCount }, (_, at): Source => ({ at, readOnly: false }));
    const store = opened(now, pool, layerCount > 1 ? 'l1' : 'l0');
    const onLayer = <T extends Act>(each: T): T => (NAMES.indexOf(each.layer) < layerCount ? each : { ...each, layer: 'l0' });
    /** The cache a layer was last given, and what it held then; none once anything was written since. */
    const given: { cache: LayerCache; records: ReadonlyMap<string, unknown> }[] = [];
    let layersNow: readonly StoreLayer[] = [];
    const does = (next: Act | { do: 'join' }): void => {
      if (next.do === 'join') return join();
      const each = onLayer(next);
      const index = NAMES.indexOf(each.layer);
      const began = now[index];
      given.length = 0;
      if (each.do !== 'replace') {
        run(store, each);
        // Unless it was given its own storage back, what a subscriber put in the layer's place holds what it did then.
        const [taken] = given;
        if (each.do !== 'reset' || !taken || storageAt(began) === storageAt(now[index])) return;
        expect(new Map(taken.cache.entries())).toEqual(taken.records);
        t.count('replaced partway through a reset');
        return;
      }
      if (each.source !== SAME) now[index] = each.source;
      // Given the source it has, a layer is not replaced.
      layersNow = [];
      store.setLayer(each.layer, sourceOf(now[index], pool));
      const cache = layersNow[index]?.cache;
      if (cache) given.push({ cache, records: new Map(cache.entries()) });
    };
    /** All a leaf says, and all the selector it is split by does. */
    const stateOf = (path: string): unknown => [store.get(path), store.scope(path), store.isAuto(path), store.isSet(path), path === 'n' && stateOf('mode')];
    /** What the last replacement told of, as it was then, and how many notices each cache had raised. */
    let last = { told: new Map<string, unknown>(), raised: new Map<LayerCache, number>() };
    const raised: Raised[] = [];
    watch.replaced = (paths, layers) => {
      layersNow = layers;
      last = { told: new Map(paths.map((path) => [path, stateOf(path)])), raised: new Map(layers.map(({ cache }) => [cache, cache.notices?.raised ?? 0])) };
      raised.push({ isReplacement: true, known: new Set() });
    };
    watch.changed = ({ cache }) => {
      const isBefore = (cache.notices?.told ?? 0) < (last.raised.get(cache) ?? 0);
      raised.push({ isReplacement: false, known: new Set(isBefore ? PATHS.filter((path) => last.told.has(path) && deepEqual(last.told.get(path), stateOf(path))) : []) });
    };
    // What a batch raises is told of as one. One inside another ends with nothing more to join.
    watch.batch = () => {
      const from = raised.length;
      return () => { if (raised.length > from) raised.splice(from, raised.length, { isReplacement: false, known: new Set() }); };
    };
    /** What each subscriber last heard of each leaf, or read as it came. */
    const heard: Map<string, unknown>[] = [];
    /** What each leaf told of since the last act outside a subscriber was then, less its value. */
    const states = new Map<string, unknown>();
    const heldState = (path: string): unknown => [store.scope(path), store.isAuto(path), store.unset().has(path)];
    const nested: (Act | { do: 'join' })[][] = [];
    const notices: string[][] = [];
    /** The leaves told of again for nothing. */
    const again: string[] = [];
    /** How many of `raised` were told of. */
    let toldOf = 0;
    /** The leaves a notice raised by no change named for nothing. */
    const idle: string[] = [];
    const check = (changes: readonly PrefChange[]): void => {
      const from = raised[toldOf];
      if (from) {
        toldOf++;
        again.push(...changes.filter(({ path }) => from.known.has(path)).map(({ path }) => path));
        if (from.known.size > 0) t.count('raised before a replacement, and told after');
        if (from.isReplacement && notices.length > 0) t.count('replaced from a subscriber');
      } else {
        idle.push(...changes.filter(({ path, value }) => heard.every((hears) => deepEqual(hears.get(path), value)) && (!states.has(path) || deepEqual(states.get(path), heldState(path)))).map(({ path }) => path));
        t.count(layerCount > 1 ? 'put right' : 'put right in one layer');
      }
      notices.push(changes.map(({ path }) => path).sort());
      for (const { path } of changes) states.set(path, heldState(path));
    };
    const join = (isFirst = false): void => {
      const hears = new Map(PATHS.map((path) => [path, store.get(path)]));
      heard.push(hears);
      store.subscribe((changes) => {
        if (isFirst) check(changes);
        for (const { path, value } of changes) hears.set(path, value);
        // All from inside one notice, so that what the first of them raise is still to come when a later one replaces a layer.
        if (isFirst) nested.shift()?.forEach(does);
      });
    };
    for (let i = 0; i < SUBSCRIBERS; i++) join(i === 0);
    for (const { acts, isBatch, nested: inside } of steps) {
      const first = onLayer(acts[0]!);
      const isAlone = acts.length === 1 && inside.length === 0;
      nested.push(...inside);
      const before = valuesOf(store);
      const was = now[NAMES.indexOf(first.layer)];
      notices.length = 0;
      raised.length = 0;
      toldOf = 0;
      let wanted: string[][] | undefined;
      if (isAlone && first.do !== 'replace') {
        await store.flush();
        const watching = { ...watch };
        stopWatching();
        wanted = await freshly(now, pool, first);
        Object.assign(watch, watching);
      }
      const settling = (make: () => void, isOne = true): void => {
        states.clear();
        const before = notices.length;
        make();
        // Told alone, a replacement says nothing of a leaf that only its state changed for.
        if (isOne && notices.length - before > 1) expect([...states.keys()].map(heldState)).toEqual([...states.values()]);
      };
      if (isBatch) settling(() => store.batch(() => acts.forEach(does)));
      // A store of one layer tells of each leaf reset by itself, and a replacement is alone after any of them.
      else for (const each of acts) settling(() => does(each), layerCount > 1 || each.do !== 'reset');
      if (wanted) {
        // A batch is one notice, where the writes in it may each be told in their own.
        if (isBatch) expect(notices.flat()).toEqual([...new Set(wanted.flat())].sort());
        // Two layers over one storage each raise one, in the order the store came to hear them.
        else expect([notices.length, notices.flat().sort()]).toEqual([wanted.length, wanted.flat().sort()]);
        if (first.do === 'mode' && wanted.some((paths) => paths.includes('n'))) t.count('a selector told with what it splits');
      } else if (isAlone) {
        const changed = PATHS.filter((path, i) => !deepEqual(before[i], store.get(path)));
        const is = now[NAMES.indexOf(first.layer)];
        const isSame = deepEqual(was, is) && (!is || 'at' in is);
        expect(notices).toEqual(isSame ? [] : [changed.sort()]);
        t.count(isSame ? 'replaced by the same' : changed.length > 0 ? 'replaced, and changed' : 'replaced by what reads the same');
      }
      for (const hears of heard) expect(PATHS.map((path) => hears.get(path))).toEqual(valuesOf(store));
      expect([again, idle]).toEqual([[], []]);
      nested.length = 0;
    }
    stopWatching();
    expect(await store.flush()).toBe(true);
    await settle();
    const inUse = new Set(now.flatMap((each) => (each && 'at' in each ? [each.at] : [])));
    expect(pool.map(({ seen }) => seen.live)).toEqual(pool.map((_, i) => (inUse.has(i) ? 1 : 0)));
    const fresh = opened(now, pool, writesOf(now));
    expect(all(store)).toEqual(all(fresh));
    await Promise.all([store.close(), fresh.close()]);
    expect(pool.map(({ seen }) => seen.live)).toEqual(pool.map(() => 0));
  }), runs(800));
  const labels = ['replaced by the same', 'replaced, and changed', 'replaced by what reads the same', 'replaced from a subscriber', 'raised before a replacement, and told after', 'a selector told with what it splits', 'put right'];
  for (const label of labels) t.atLeast(label, 5);
  t.atLeast('replaced partway through a reset', 1);
}, timeoutFor(800, 30));
