import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VERSION_RECORD, type PrefGroup } from '@weasel-js/prefs-schema';
import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { openPrefsSync } from './open';
import { testStorage } from './openLayers.fixture';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';
import { group, layerOf, number } from './store.notices.fixture';

const SCHEMA = group({ n: number(), m: number(), k: number() });
type Store = PrefsStore<PrefGroup>;

let error: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  error = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); });

/** What a subscriber added now hears, each change as `path value`, and a notice of none as `-`. */
const hearing = (store: Store): string[] => {
  const heard: string[] = [];
  store.subscribe((changes) => heard.push(...(changes.length === 0 ? ['-'] : changes.map(({ path, value }: PrefChange) => `${path} ${value}`))));
  return heard;
};
const changesIn = (heard: readonly string[]): string[] => heard.filter((each) => each !== '-');

/** A store over `c`, `a`, and `b`, nearest first, with `n` at 5, 1, and 1, and behind them nothing, or what reads `a`'s storage and
 *  hears of a write to it after `a` has. */
const three = (mirrorsA = false): Store => {
  const a = testStorage({ n: 1 }).storage;
  const store = openPrefsSync(SCHEMA, {
    layers: [{ name: 'c', storage: testStorage({ n: 5 }).storage }, { name: 'a', storage: a }, { name: 'b', storage: testStorage({ n: 1 }).storage }, { name: 'last', values: {} }],
    writes: 'a',
  }) as Store;
  if (mirrorsA) store.setLayer('last', { storage: a, readOnly: true });
  return store;
};
/** Runs each of `turns` as the store tells its next notice, before any subscriber added later hears it. */
const onNotices = (store: Store, turns: readonly (() => void)[]): void => {
  const left = [...turns];
  store.subscribe(() => left.shift()?.());
};

describe('a subscriber ends on what the store reads, where each of two changes hides the other', () => {
  /** Leaves `n` at 3 from `b`, `a` still to be heard of. */
  const uncover = (store: Store): void => {
    store.reset('n', { layer: 'c' });
    store.set('n', 3, { layer: 'b' });
    store.reset('n', { layer: 'a' });
  };
  /** Puts `n` back to 1, which no notice tells of: `a` covers `b`'s, and `b` holds what `a` did as `a`'s are heard. */
  const cover = (store: Store): void => {
    store.set('n', 1, { layer: 'a' });
    store.set('n', 1, { layer: 'b' });
  };

  it.each<[string, (store: Store) => (() => void)[], string[], boolean?]>([
    ['writes made hearing two notices', (store) => [() => uncover(store), () => cover(store)], ['m 1', 'n 3', 'n 1']],
    ['the second in a batch', (store) => [() => uncover(store), () => store.batch(() => cover(store))], ['m 1', 'n 3', 'n 1']],
    ['the second made once every notice of the first pass was told', (store) => [() => {
      store.reset('n', { layer: 'c' });
      store.set('n', 3, { layer: 'b' });
      store.set('m', 2, { layer: 'a' });
      store.reset('n', { layer: 'a' });
    }, () => {}, () => {}, () => cover(store)], ['m 1', 'n 3', 'm 2', 'n 1']],
    ['the layer last to be heard of being only read, over the same storage', (store) => [() => uncover(store), () => cover(store)], ['m 1', 'n 3', 'n 1'], true],
    ['the subscriber that writes throwing', (store) => [() => uncover(store), () => {
      cover(store);
      throw new Error('app');
    }], ['m 1', 'n 3', 'n 1']],
  ])('%s', (_, turnsOf, wanted, mirrorsA) => {
    const store = three(mirrorsA);
    onNotices(store, turnsOf(store));
    const heard = hearing(store);
    store.set('m', 1, { layer: 'a' });
    expect([changesIn(heard), store.get('n')]).toEqual([wanted, 1]);
  });

  it('the last change heard of being to a record no one is told of', () => {
    const [c, a, b] = [layerOf({ n: 5 }), layerOf({ n: 1 }), layerOf({ n: 1 })];
    const store = createPrefsStore(SCHEMA, { layers: [{ name: 'c', cache: c.cache }, { name: 'a', cache: a.cache }, { name: 'b', cache: b.cache }], writes: 'a' }) as Store;
    onNotices(store, [() => uncover(store), () => {
      cover(store);
      a.write(VERSION_RECORD, 1);
    }]);
    const heard = hearing(store);
    store.set('m', 1, { layer: 'a' });
    expect([heard.filter((each) => each !== '-'), heard.at(-1), store.get('n')]).toEqual([['m 1', 'n 3', 'n 1'], 'n 1', 1]);
  });

  it('one added between them, though those before it already are', () => {
    const store = three();
    let late: string[] = [];
    let readFirst: unknown;
    onNotices(store, [() => {
      store.set('m', 1, { layer: 'b' });
      store.set('n', 3, { layer: 'c' });
    }, () => {
      readFirst = store.get('n');
      late = hearing(store);
      store.setLayer('c', undefined);
    }]);
    const heard = hearing(store);
    store.set('n', 1, { layer: 'c' });
    expect([readFirst, changesIn(late).at(-1), changesIn(heard).filter((each) => each.startsWith('n')).at(-1), store.get('n')]).toEqual([3, 'n 1', 'n 1', 1]);
  });

  it('and hears no more once the store is closed partway', () => {
    const store = three();
    onNotices(store, [() => uncover(store), () => {
      cover(store);
      void store.close();
    }]);
    const heard = hearing(store);
    store.set('m', 1, { layer: 'a' });
    expect([heard, store.get('n'), error.mock.calls]).toEqual([['m 1'], 1, []]);
  });
});

describe('in a store of one layer whose writes wait to be told of as the layer is replaced', () => {
  const alone = (): Store => openPrefsSync(SCHEMA, { storage: testStorage().storage, prefix: '' }) as Store;

  it('a write the new source holds too is told of', () => {
    const store = alone();
    onNotices(store, [() => {
      store.set('m', 1);
      store.set('n', 5);
    }, () => store.setLayer('user', { values: { k: 1, m: 1, n: 5 } })]);
    const heard = hearing(store);
    store.set('k', 1);
    expect([changesIn(heard), store.get('n')]).toEqual([['k 1', 'm 1', 'n 5'], 5]);
  });

  it('a value told between two that are the same is put right', () => {
    const { storage } = testStorage();
    const store = openPrefsSync(SCHEMA, { storage, prefix: '' }) as Store;
    onNotices(store, [() => {
      store.set('n', 7);
      store.setLayer('user', undefined);
      store.setLayer('user', { storage });
    }, () => store.set('n', 5), () => store.setLayer('user', { values: { k: 1, n: 7 } })]);
    const heard = hearing(store);
    store.set('k', 1);
    expect([changesIn(heard).filter((each) => each.startsWith('n')), store.get('n')]).toEqual([['n 5', 'n 7'], 7]);
  });
});

it('a store of one layer whose cache does not count its notices is told of another writer\'s change once, as it comes', async () => {
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: '' });
  // Tells of a change to `n` some time after it shows, as a cache several holders share does of another's.
  const subscribe = (listener: Parameters<typeof cache.subscribe>[0]) => cache.subscribe((changes) => {
    if (changes[0]!.name === 'n') queueMicrotask(() => listener(changes));
    else listener(changes);
  });
  const uncounted = new Proxy(cache, { get: (_, key) => (key === 'notices' ? undefined : key === 'subscribe' ? subscribe : Reflect.get(cache, key)) });
  const store = createPrefsStore(SCHEMA, uncounted) as Store;
  expect(store.get('n')).toBe(0);
  onNotices(store, [() => store.set('m', 2)]);
  const heard = hearing(store);
  cache.set('n', 5);
  store.batch(() => store.set('k', 1));
  await Promise.resolve();
  expect(heard).toEqual(['k 1', 'm 2', 'n 5']);
});

it('tells once of each write made hearing another, where every notice says what the store reads', () => {
  const store = three();
  onNotices(store, [() => {
    store.set('n', 6, { layer: 'c' });
    store.set('m', 2, { layer: 'a' });
    store.set('k', 3, { layer: 'b' });
  }]);
  const heard = hearing(store);
  store.set('m', 1, { layer: 'a' });
  expect(heard).toEqual(['m 1', 'n 6', 'k 3', 'm 2']);
});

it.each([true, false])('tells of a batch before a write made by a subscriber hearing it, several layers: %s', (several) => {
  const store = several ? three() : openPrefsSync(SCHEMA, { storage: testStorage().storage, prefix: '' }) as Store;
  onNotices(store, [() => store.set('m', 2)]);
  const heard = hearing(store);
  store.batch(() => store.set('k', 1));
  expect(heard).toEqual(['k 1', 'm 2']);
});
