/** A layer replaced while something the store does to it is under way. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import type { PrefCacheLayer, PrefLayerSource } from './layers';
import { openPrefsSync } from './open';
import { createOpenCaches } from './openCaches';
import { settle, testStorage } from './openLayers.fixture';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';
import { group, number } from './store.notices.fixture';
import { alone, at, make, scoped, where } from './store.layerWrites.fixture';

const leaves = group({ n: number({ layers: ['near', 'user'] }), m: number({ layers: ['near', 'user'] }), far: number({ layers: ['far', 'user'] }) });
const SCHEMA: PrefGroup = { ...leaves, children: { ...leaves.children, g: group({ a: number(), b: number() }) } };
const OLD = { n: 1, m: 2, far: 3, 'g.a': 4, 'g.b': 5 };
const NEW = { n: 11, m: 12, far: 13, 'g.a': 14, 'g.b': 15 };
const PATHS = Object.keys(OLD);
type Store = PrefsStore<PrefGroup>;
const read = (store: Store): unknown => Object.fromEntries(PATHS.map((path) => [path, store.get(path)]));
const heldIn = ({ held }: ReturnType<typeof testStorage>): unknown => Object.fromEntries(PATHS.map((path) => [path, held(path)]));

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

/** Runs `then` once, as `subscribe` first tells of something. */
const onFirst = (subscribe: (listener: () => void) => unknown, then: () => void): void => {
  let isDone = false;
  subscribe(() => {
    if (isDone) return;
    isDone = true;
    then();
  });
};

describe('a reset whose layer is replaced by a subscriber hearing its first leaf', () => {
  const openAlone = () => {
    const [a, b] = [testStorage(OLD), testStorage(NEW)];
    const store = openPrefsSync(SCHEMA, { storage: a.storage, prefix: '' }) as Store;
    const heard: PrefChange[][] = [];
    return { a, b, store, heard, listen: () => store.subscribe((changes) => heard.push(changes)) };
  };

  it('puts back what it began on, and leaves the new storage alone', async () => {
    const { a, b, store, heard, listen } = openAlone();
    onFirst(store.subscribe, () => store.setLayer('user', { storage: b.storage }));
    listen();
    store.reset();
    expect(read(store)).toEqual(NEW);
    expect(heard.map((changes) => changes.map(({ path }) => path))).toEqual([['n'], PATHS]);
    expect(await store.flush()).toBe(true);
    await settle();
    expect([heldIn(a), heldIn(b), a.seen.live]).toEqual([{}, NEW, 0]);
  });

  it('so does one of a group', async () => {
    const { a, b, store } = openAlone();
    onFirst(store.subscribe, () => store.setLayer('user', { storage: b.storage }));
    store.reset('g');
    expect(read(store)).toEqual(NEW);
    expect([await store.flush(), heldIn(a), heldIn(b)]).toEqual([true, { n: 1, m: 2, far: 3 }, NEW]);
  });

  it.each<[string, PrefLayerSource | undefined]>([['fixed values', { values: NEW }], ['nothing', undefined]])('given %s, nothing is written to it', async (_, source) => {
    const { a, store } = openAlone();
    onFirst(store.subscribe, () => store.setLayer('user', source));
    store.reset();
    expect(read(store)).toEqual(source ? NEW : { n: 0, m: 0, far: 0, 'g.a': 0, 'g.b': 0 });
    expect([await store.flush(), heldIn(a)]).toEqual([true, {}]);
  });

  it('given other storage and then its own back, all of it is put back', async () => {
    const { a, b, store } = openAlone();
    onFirst(store.subscribe, () => {
      store.setLayer('user', { storage: b.storage });
      store.setLayer('user', { storage: a.storage });
    });
    store.reset();
    expect(store.unset().size).toBe(PATHS.length);
    expect([await store.flush(), heldIn(a), heldIn(b)]).toEqual([true, {}, NEW]);
  });

  it('what the subscriber itself writes goes to the new storage', async () => {
    const { a, b, store } = openAlone();
    onFirst(store.subscribe, () => {
      store.setLayer('user', { storage: b.storage });
      store.set('m', 9);
    });
    store.reset();
    expect([store.get('m'), await store.flush(), heldIn(a), heldIn(b)]).toEqual([9, true, {}, { ...NEW, m: 9 }]);
  });

  it('tells once of each leaf where nothing is replaced', () => {
    const { store, heard, listen } = openAlone();
    listen();
    store.reset();
    expect(heard.map((changes) => changes.map(({ path, value }) => [path, value]))).toEqual(PATHS.map((path) => [[path, 0]]));
  });

  it('reads as reset where the store is closed instead', async () => {
    const { store } = openAlone();
    onFirst(store.subscribe, () => void store.close());
    store.reset();
    expect(store.unset().size).toBe(PATHS.length);
  });
});

describe('a reset in a store of several layers, one replaced by what hears its cache ahead of the store', () => {
  const several = () => {
    const caches = createOpenCaches({ areLent: false });
    const [near, far, next] = [testStorage(OLD), testStorage(OLD), testStorage(NEW)];
    const layer = (name: string, { storage }: typeof near): PrefCacheLayer => ({ name, ...caches.hold({ storage, prefix: '', readOnly: false }, []) });
    const layers = [layer('near', near), layer('far', far)];
    const store = createPrefsStore(SCHEMA, {
      layers, writes: 'near', open: (_, source) => caches.hold({ storage: (source as { storage: typeof next.storage }).storage, prefix: '', readOnly: false }, []),
    }) as Store;
    return { near, far, next, layers, store };
  };

  it('the one being reset', async () => {
    const { near, next, layers, store } = several();
    onFirst(layers[0]!.cache.subscribe, () => store.setLayer('near', { storage: next.storage }));
    store.reset(undefined, { layer: 'near' });
    expect([await store.flush(), heldIn(near), heldIn(next)]).toEqual([true, { far: 3 }, NEW]);
  });

  it('one the reset comes to later', async () => {
    const { near, far, next, layers, store } = several();
    onFirst(layers[0]!.cache.subscribe, () => store.setLayer('far', { storage: next.storage }));
    store.reset();
    expect([await store.flush(), heldIn(near), heldIn(far), heldIn(next)]).toEqual([true, { far: 3 }, { n: 1, m: 2, 'g.a': 4, 'g.b': 5 }, NEW]);
  });
});

it.each([true, false])('a layer replaced between two writes of a batch keeps the first in what it had and takes the second in the new, several layers: %s', async (several) => {
  const [a, b] = [testStorage(OLD), testStorage(NEW)];
  const store = openPrefsSync(SCHEMA, { layers: [{ name: 'user', storage: a.storage }, ...(several ? [{ name: 'shipped', values: {} }] : [])] }) as Store;
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  store.batch(() => {
    store.set('n', 6);
    store.setLayer('user', { storage: b.storage });
    store.set('m', 7);
  });
  expect(read(store)).toEqual({ ...NEW, m: 7 });
  expect(heard.map((changes) => Object.fromEntries(changes.map(({ path, value }) => [path, value])))).toEqual([{ ...NEW, m: 7 }]);
  expect([await store.flush(), heldIn(a), heldIn(b)]).toEqual([true, { ...OLD, n: 6 }, { ...NEW, m: 7 }]);
});

it.each([false, true])('keeps a sibling option written during a scoped reset (cascade %s)', (cascade) => {
  const initial = where({ ui: 1, core: 2 });
  const schema = group({ n: scoped(), m: scoped() });
  for (const layered of [false, true]) {
    const { store, cache } = layered
      ? (() => {
        const { store, caches } = make(schema, { user: { n: initial, m: initial } });
        return { store, cache: caches.user };
      })()
      : alone(schema, { n: initial, m: initial });
    onFirst(cache.subscribe, () => store.set('m', 3, at('core')));
    store.reset('', { ...at('ui'), cascade });
    expect(store.get('m', at('core'))).toBe(3);
    expect(store.get('m', at('ui'))).toBe(0);
  }
});
