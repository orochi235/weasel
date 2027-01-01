import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerPrefKind, type PrefGroup, type PrefValueBase } from '@weasel-js/prefs-schema';
import { createMemoryAdapter, createRecordCache, type SyncStorageAdapter } from '@weasel-js/storage';
import type { PrefLayerSource } from './layers';
import { openPrefsSync } from './open';
import { createOpenCaches } from './openCaches';
import type { PrefsLayersOptions } from './openLayers';
import { lateStorage, settle, testStorage } from './openLayers.fixture';
import { createPrefsStore, type PrefChange, type PrefsStore } from './store';
import { at, scoped, where } from './store.layerWrites.fixture';
import { group, MODE, number } from './store.notices.fixture';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { 'test-odd': PrefValueBase<'test-odd', string> }
}

const SCHEMA = group({ n: number(), m: number(), k: number(), here: number({ layers: ['repo', 'user'] }), mine: number({ layers: ['repo'] }) });

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const warnings = (): string[] => warn.mock.calls.map(([text]: unknown[]) => String(text));
const told = (values: Record<string, unknown>) => Object.entries(values).map(([path, value]) => ({ path, value, origin: 'local' }));

/** A store over `repo`, which can lock, then `user`, the one `writes` names, then `shipped`, fixed. */
function opened(repo: PrefLayerSource, user: Record<string, unknown> = {}, shipped: Record<string, unknown> = {}, schema: PrefGroup = SCHEMA) {
  const own = testStorage(user);
  const store = openPrefsSync(schema, {
    layers: [{ name: 'repo', label: 'Repository', canLock: true, ...repo }, { name: 'user', storage: own.storage }, { name: 'shipped', values: shipped }],
    writes: 'user',
  }) as PrefsStore<PrefGroup>;
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return { store, user: own, heard };
}

/** A store of one layer over `storage`. */
function alone(storage: SyncStorageAdapter, schema: PrefGroup = SCHEMA) {
  const store = openPrefsSync(schema, { storage, prefix: '' }) as PrefsStore<PrefGroup>;
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return { store, heard };
}

describe('replacing a layer', () => {
  it('tells subscribers once, of each leaf whose value changed', async () => {
    const [a, b] = [testStorage({ n: 1, m: 2, k: 3 }), testStorage({ n: 5, m: 2 })];
    const { store, heard } = opened({ storage: a.storage }, { k: 3 });
    store.setLayer('repo', { storage: b.storage });
    expect([store.values(), heard]).toEqual([{ n: 5, m: 2, k: 3, here: 0, mine: 0 }, [told({ n: 5 })]]);
    await settle();
    expect(a.seen.live).toBe(0);
  });

  it('tells the same in a store of one layer, however it was opened and whether or not it was read', () => {
    const next = testStorage({ 'p.n': 5, 'p.m': 2 });
    const from = { storage: testStorage({ 'p.n': 1, 'p.m': 2 }).storage, prefix: 'p.' };
    for (const options of [from, { layers: [{ name: 'user', ...from }] }]) {
      const store = openPrefsSync(SCHEMA, options);
      const heard: PrefChange[][] = [];
      store.subscribe((changes) => heard.push(changes));
      store.setLayer('user', { storage: next.storage, prefix: 'p.' });
      expect([heard, store.get('n')]).toEqual([[told({ n: 5 })], 5]);
      store.set('m', 3);
      expect(heard[1]).toEqual(told({ m: 3 }));
    }
  });

  it('tells of a leaf whose value holds at the current option only that something changed', () => {
    const schema = group({ n: scoped() });
    const { store, heard } = opened({ values: { n: where({ ui: 1 }, 2) } }, {}, {}, schema);
    store.setLayer('repo', { values: { n: where({ ui: 5 }, 2) } });
    expect([heard, store.get('n', at('ui'))]).toEqual([[[]], 5]);
  });

  it('keeps its label, place, and canLock, and applies the new source\'s locks', () => {
    const { store, heard } = opened({ values: {} }, { n: 5 }, { n: 7 });
    store.setLayer('repo', { values: { m: 1 }, locks: ['n'] });
    expect(store.layers().map(({ name, label, locks }) => [name, label, locks])).toEqual([['repo', 'Repository', ['n']], ['user', 'user', []], ['shipped', 'shipped', []]]);
    expect([store.get('n'), store.blocked('n'), heard]).toEqual([5, { why: 'locked', by: 'repo' }, [told({ m: 1 })]]);
    store.setLayer('repo', { values: {} });
    expect([store.get('n'), store.blocked('n')]).toEqual([5, undefined]);
    store.setLayer('user', { values: { n: 2 }, locks: ['n'] });
    expect([store.get('n'), store.layers()[1]!.locks]).toEqual([2, []]);
  });

  it('hears and saves to the new source, and hears the old no more', async () => {
    const [a, b] = [testStorage({ n: 1 }), testStorage({ n: 2 })];
    const { store, heard } = opened({ storage: a.storage });
    store.setLayer('repo', { storage: b.storage });
    await settle();
    heard.length = 0;
    await a.peer.set('n', 8);
    await b.peer.set('n', 9);
    await settle();
    store.set('here', 4);
    expect(heard).toEqual([[{ path: 'n', value: 9, origin: 'remote' }], told({ here: 4 })]);
    expect([await store.flush(), a.held('here'), b.held('here')]).toEqual([true, undefined, 4]);
  });

  it('changes nothing given the storage, prefix, and readOnly it has', async () => {
    const repo = testStorage({ n: 1 });
    const { store, heard } = opened({ storage: repo.storage });
    await settle();
    store.set('here', 4);
    const before = { ...repo.seen };
    store.setLayer('repo', { storage: repo.storage, prefix: '', readOnly: false });
    expect([heard, repo.seen, store.get('here')]).toEqual([[told({ here: 4 })], before, 4]);
    store.setLayer('repo', { storage: repo.storage, readOnly: true });
    expect([store.blocked('n', { layer: 'repo' }), store.get('here')]).toEqual([{ why: 'readOnly' }, 4]);
    expect([await store.flush(), repo.held('here')]).toEqual([true, 4]);
  });

  it('joins a batch, told of once at its end', () => {
    const { store, heard } = opened({ values: { n: 1 } });
    store.batch(() => {
      store.set('m', 3);
      store.setLayer('repo', { values: { n: 2 } });
      store.setLayer('repo', { values: { n: 4, k: 1 } });
      expect([heard, store.get('n')]).toEqual([[], 4]);
    });
    expect(heard).toEqual([told({ m: 3, n: 4, k: 1 })]);
  });

  it('from inside a subscriber neither loses nor repeats a write whose notice is still to come', () => {
    const { store, heard } = opened({ storage: testStorage({ k: 1 }).storage });
    let done = false;
    store.subscribe(() => {
      if (done) return;
      done = true;
      store.set('m', 3);
      store.set('here', 4);
      store.setLayer('repo', { values: { k: 2, here: 5 } });
      store.setLayer('repo', { values: { k: 6, here: 5 } });
    });
    store.set('n', 1);
    expect(store.values()).toEqual({ n: 1, m: 3, k: 6, here: 5, mine: 0 });
    expect(heard.flat().map(({ path, value }) => `${path} ${value}`).sort()).toEqual(['here 5', 'here 5', 'k 6', 'k 6', 'm 3', 'n 1']);
  });

  it('is told of where a write to the source it replaces was still to be told of', () => {
    const { store, heard } = opened({ storage: testStorage().storage });
    let done = false;
    store.subscribe(() => {
      if (done) return;
      done = true;
      store.set('m', 3, { layer: 'repo' });
      store.setLayer('repo', { values: { m: 4 } });
    });
    store.set('n', 1, { layer: 'repo' });
    expect(heard).toEqual([told({ n: 1 }), told({ n: 0, m: 4 })]);
  });
});

it('emptying one of two layers over one storage, before it is told of a write, tells of that write', () => {
  const [a, b] = [testStorage(), testStorage()];
  const { store, heard } = opened({ storage: b.storage }, {}, { m: 1 });
  store.setLayer('user', { storage: a.storage });
  store.setLayer('repo', { storage: a.storage });
  heard.length = 0;
  const stop = store.subscribe(() => {
    stop();
    store.setLayer('repo', undefined);
  });
  store.set('m', 0);
  expect([store.get('m'), heard.flat()]).toEqual([0, told({ m: 0 })]);
});

describe('writes whose notices are still to come when a layer is replaced', () => {
  const scopedSchema = group({ n: scoped(), m: number() });
  const pathsIn = (heard: PrefChange[][]): string[] => heard.flat().map(({ path }) => path);
  /** Runs `then` once, as the first change is heard. */
  const onFirst = (store: PrefsStore<PrefGroup>, then: () => void): void => {
    const stop = store.subscribe(() => {
      stop();
      then();
    });
  };

  it('are not told of again where the replacement told of them', () => {
    const { store, heard } = opened({ values: { n: 5 } });
    onFirst(store, () => {
      store.set('n', 7, { layer: 'user' });
      store.setLayer('repo', undefined);
    });
    store.set('m', 1, { layer: 'user' });
    expect(heard).toEqual([told({ m: 1 }), told({ n: 7 }), []]);
    store.set('n', 8, { layer: 'user' });
    expect(heard[3]).toEqual(told({ n: 8 }));
  });

  it.each([true, false])('nor where the layer goes back to the storage it had, several layers: %s', (several) => {
    const { storage } = testStorage();
    const { store, heard } = several ? opened({ storage }) : alone(storage);
    const layer = several ? 'repo' : 'user';
    onFirst(store, () => {
      store.set('n', 3, { layer });
      store.set('n', 4, { layer });
      store.setLayer(layer, undefined);
      store.setLayer(layer, { storage });
    });
    store.set('m', 1, { layer });
    const inOrder = heard.map((changes) => [...changes].sort((a, b) => a.path.localeCompare(b.path)));
    expect(inOrder).toEqual([told({ m: 1 }), told({ m: 1 }), told({ m: 1, n: 4 }), [], []]);
  });

  it.each([true, false])('nor is a write that comes after left out, whatever it stores, several layers: %s', (several) => {
    const [a, b] = [testStorage(), testStorage({ n: 7 })];
    const { store, heard } = several ? opened({ storage: a.storage }) : alone(a.storage);
    const layer = several ? 'repo' : 'user';
    const last = (): string[] => heard.at(-1)!.map(({ path }) => path);
    store.setLayer(layer, { storage: b.storage });
    expect(last()).toEqual(['n']);
    store.set('n', 8, { layer });
    expect(last()).toEqual(['n']);
    store.setLayer(layer, { storage: a.storage });
    store.setLayer(layer, { storage: b.storage });
    // What it reads already, which a store of one layer tells of.
    store.set('n', 8, { layer });
    expect(last()).toEqual(several ? [] : ['n']);
  });

  it('nor of what waits behind another write it left untold', () => {
    const { storage } = testStorage();
    const { store, heard } = opened({ storage }, {}, {}, scopedSchema);
    onFirst(store, () => {
      store.set('m', 2, { layer: 'repo' });
      store.set('n', 3, { layer: 'repo', ...at('ui') });
      store.setLayer('repo', undefined);
      store.setLayer('repo', { storage });
    });
    store.set('m', 1, { layer: 'repo' });
    expect(heard.map((changes) => changes.map(({ path }) => path))).toEqual([['m'], ['m'], ['m'], [], ['n']]);
  });

  it('are not told of again by the second of two layers over one storage', () => {
    const { storage } = testStorage({ m: 1 });
    const { store, heard } = opened({ storage }, {}, { m: 9 });
    store.setLayer('shipped', { storage, readOnly: false });
    heard.length = 0;
    onFirst(store, () => {
      store.set('m', 0, { layer: 'user' });
      store.reset('m', { layer: 'repo' });
      store.setLayer('user', { values: {} });
    });
    store.set('n', 1, { layer: 'repo' });
    expect(heard.flat().filter(({ path }) => path === 'm')).toHaveLength(1);
  });

  it.each([true, false])('a selector changing after it tells of every leaf split by it, several layers: %s', (several) => {
    const split = { $by: 'mode', $in: { dark: 7, light: 7 } };
    const schema = group({ mode: MODE, n: number({ scopes: [{ selector: 'mode' }] }) });
    const { store, heard } = several ? opened({ values: {} }, {}, {}, schema) : alone(testStorage().storage, schema);
    store.setLayer('user', { storage: testStorage({ n: split }).storage });
    heard.length = 0;
    for (const value of ['light', 'dark', 'light']) store.set('mode', value, { layer: 'user' });
    expect(heard.map((changes) => changes.map(({ path }) => path))).toEqual([['mode', 'n'], ['mode', 'n'], ['mode', 'n']]);
  });

  it.each([true, false])('are still told of where it did not, several layers: %s', (several) => {
    const { storage } = testStorage();
    const { store, heard } = several ? opened({ storage }, {}, {}, scopedSchema) : alone(storage, scopedSchema);
    const layer = several ? 'repo' : 'user';
    onFirst(store, () => {
      store.set('n', 3, { layer, ...at('ui') });
      store.setLayer(layer, undefined);
      store.setLayer(layer, { storage });
    });
    store.set('m', 1, { layer });
    expect([store.get('n', at('ui')), pathsIn(heard)]).toEqual([3, ['m', 'm', 'm', 'n']]);
  });

  it('are told of by the replacement where they waited on the layer it emptied', () => {
    const { storage } = testStorage();
    const { store, heard } = opened({ values: {} }, {}, {}, scopedSchema);
    store.setLayer('user', { storage });
    store.setLayer('repo', { storage });
    heard.length = 0;
    onFirst(store, () => store.setLayer('repo', undefined));
    store.set('n', 3, { layer: 'user', ...at('ui') });
    expect([store.get('n', at('ui')), pathsIn(heard)]).toEqual([3, ['n']]);
  });
});

describe('every subscriber ends on what the store reads, where one writes on hearing', () => {
  /** What a second subscriber hears of `n` once a first ran `then` on the first notice of `write`. */
  const second = (store: PrefsStore<PrefGroup>, then: () => void, write: () => void): unknown[] => {
    const stop = store.subscribe(() => {
      stop();
      then();
    });
    const heard: unknown[] = [];
    store.subscribe((changes) => { for (const { path, value } of changes) if (path === 'n') heard.push(value); });
    write();
    return heard;
  };

  it.each([true, false])('a write, and the layer away and back, several layers: %s', (several) => {
    const { storage } = testStorage();
    const { store } = several ? opened({ values: {} }) : alone(testStorage().storage);
    store.setLayer('user', { storage });
    const heard = second(store, () => {
      store.set('n', 4, { layer: 'user' });
      store.setLayer('user', undefined);
      store.setLayer('user', { storage });
    }, () => store.set('n', 3, { layer: 'user' }));
    expect([heard.at(-1), store.get('n')]).toEqual([4, 4]);
  });

  it.each([true, false])('a layer replaced, several layers: %s', (several) => {
    const { store } = several ? opened({ values: {} }) : alone(testStorage().storage);
    const heard = second(store, () => store.setLayer('user', { values: { n: 9 } }), () => store.set('n', 3, { layer: 'user' }));
    expect([heard, store.get('n')]).toEqual([[3, 9], 9]);
  });

  it('a write to another layer', () => {
    const { store } = opened({ storage: testStorage().storage });
    const heard = second(store, () => store.set('n', 4, { layer: 'repo' }), () => store.set('n', 3, { layer: 'user' }));
    expect([heard, store.get('n')]).toEqual([[3, 4], 4]);
  });
});

describe('emptying a layer', () => {
  it('reads fall through, and writes to it are refused', () => {
    const { store, heard } = opened({ values: { n: 1 }, locks: ['k'] }, { n: 5 });
    store.setLayer('repo', undefined);
    store.setLayer('repo', undefined);
    expect([store.get('n'), heard]).toEqual([5, [told({ n: 5 })]]);
    expect(store.layers()[0]).toEqual({ name: 'repo', label: 'Repository', writable: false, locks: [] });
    expect([store.blocked('n'), store.blocked('n', { layer: 'repo' }), store.blocked('mine')]).toEqual([undefined, { why: 'empty' }, { why: 'empty' }]);
    store.set('n', 9, { layer: 'repo' });
    store.lock('n', { layer: 'repo' });
    expect([store.get('n'), store.layers()[0]!.locks]).toEqual([5, []]);
    expect(warnings()).toEqual([expect.stringContaining('"repo" has no storage'), expect.stringContaining('"repo" has no storage')]);
  });

  it('a leaf listing it first writes to the next one there that can be written', async () => {
    const [a, b] = [testStorage(), testStorage()];
    const { store, user } = opened({ storage: a.storage });
    store.set('here', 1);
    store.setLayer('repo', undefined);
    store.set('here', 2);
    store.setLayer('repo', { values: {} });
    store.set('here', 3);
    store.setLayer('repo', { storage: b.storage });
    store.set('here', 4);
    expect([await store.flush(), a.held('here'), user.held('here'), b.held('here')]).toEqual([true, 1, 3, 4]);
  });

  it('the one `writes` names refuses what names no layer, and takes it again once it has storage', async () => {
    const next = testStorage();
    const { store, user } = opened({ storage: testStorage().storage }, { n: 1 });
    for (const [source, why] of [[undefined, 'empty'], [{ values: {} }, 'readOnly'], [{ storage: next.storage, readOnly: true }, 'readOnly']] as const) {
      store.setLayer('user', source);
      store.set('n', 9);
      expect([store.blocked('n'), store.get('n'), store.writable]).toEqual([{ why }, 0, false]);
    }
    store.setLayer('user', { storage: next.storage });
    store.set('n', 9);
    expect([await store.flush(), store.writable, next.held('n'), user.held('n')]).toEqual([true, true, 9, 1]);
  });

  it('a lone layer refuses writes the same way', () => {
    const { storage } = testStorage({ n: 1 });
    for (const options of [{ storage, prefix: '' }, { layers: [{ name: 'user', storage }] }, { layers: [{ name: 'user', values: { n: 1 } }] }]) {
      const store = openPrefsSync(SCHEMA, options);
      expect(store.get('n')).toBe(1);
      for (const [source, why, value] of [[undefined, 'empty', 0], [{ values: { n: 3 } }, 'readOnly', 3]] as const) {
        store.setLayer('user', source);
        store.set('n', 9);
        expect([store.get('n'), store.blocked('n'), store.writable]).toEqual([value, { why }, false]);
      }
      store.setLayer('user', { storage: testStorage().storage });
      store.set('n', 9);
      expect([store.get('n'), store.blocked('n'), store.writable]).toEqual([9, undefined, true]);
    }
  });
});

describe('a second layer given storage to write to', () => {
  it.each<[string, (user: SyncStorageAdapter) => PrefsLayersOptions]>([
    ['`writes` names', (storage) => ({ layers: [{ name: 'repo', values: {} }, { name: 'user', storage }], writes: 'user' })],
    ['was the only one at open', (storage) => ({ layers: [{ name: 'repo', values: {} }, { name: 'user', storage }] })],
    ['was the first given storage', () => ({ layers: [{ name: 'repo', values: {} }, { name: 'user', values: {} }] })],
  ])('leaves plain writes going to the one that %s', async (_, options) => {
    const [user, repo] = [testStorage(), testStorage()];
    const store = openPrefsSync(SCHEMA, options(user.storage));
    store.setLayer('user', { storage: user.storage });
    store.setLayer('repo', { storage: repo.storage });
    store.set('n', 3);
    expect([await store.flush(), repo.held('n'), user.held('n'), store.layers().map(({ writable }) => writable)]).toEqual([true, undefined, 3, [true, true]]);
    store.setLayer('user', undefined);
    store.set('n', 4);
    expect([store.blocked('n'), await store.flush(), repo.held('n')]).toEqual([{ why: 'empty' }, true, undefined]);
  });
});

describe('writes queued for the storage a layer had', () => {
  it('still reach it, and none reach the new', async () => {
    const [a, b, c] = [testStorage(), testStorage(), testStorage()];
    const { store } = opened({ storage: a.storage });
    store.set('here', 1);
    const sent = a.seen.writes;
    store.setLayer('repo', { storage: b.storage });
    expect(a.seen.writes).toBeGreaterThan(sent);
    store.set('here', 2);
    store.setLayer('repo', { storage: c.storage });
    store.set('here', 3);
    expect(await store.flush()).toBe(true);
    expect([a, b, c].map(({ held }) => held('here'))).toEqual([1, 2, 3]);
    expect([a, b, c].map(({ seen }) => seen.live)).toEqual([0, 0, 1]);
  });

  it('are tried again where storage rejects them, flush answering false until they land', async () => {
    vi.useFakeTimers();
    const [a, b] = [testStorage(), testStorage()];
    a.gate.ready = async () => { throw new Error('away'); };
    const { store } = opened({ storage: a.storage });
    store.set('here', 1);
    store.setLayer('repo', { storage: b.storage });
    await vi.advanceTimersByTimeAsync(0);
    expect([await store.flush(), a.seen.live]).toEqual([false, 1]);
    a.gate.ready = async () => {};
    await vi.advanceTimersByTimeAsync(30_000);
    expect([a.held('here'), a.seen.live, await store.flush()]).toEqual([1, 0, true]);
  });

  it.each<[string, Record<string, unknown>, boolean]>([
    ['have landed, on a later try', {}, true],
    ['never will, their storage being newer than this build', { $version: 9 }, false],
  ])('are asked of no more once they %s', async (_, records, lands) => {
    vi.useFakeTimers();
    const a = testStorage(records);
    a.gate.ready = async () => { throw new Error('away'); };
    const caches = createOpenCaches({ areLent: false });
    const held = caches.hold({ storage: a.storage, prefix: '', readOnly: false }, []);
    const store = createPrefsStore(SCHEMA, { layers: [{ name: 'user', ...held }], open: () => caches.hold({ storage: testStorage().storage, prefix: '', readOnly: false }, []) });
    store.set('n', 1);
    store.setLayer('user', { storage: testStorage().storage });
    expect(await store.flush()).toBe(false);
    a.gate.ready = async () => {};
    await vi.advanceTimersByTimeAsync(30_000);
    const asked = vi.spyOn(held.cache, 'flush');
    const closed = vi.spyOn(held.cache, 'close');
    expect([await store.flush(), await store.flush(), a.held('n')]).toEqual([lands, lands, lands ? 1 : undefined]);
    expect([await store.close(), asked.mock.calls.length, closed.mock.calls.length, a.seen.live]).toEqual([lands, 0, 0, 0]);
  });

  it('are waited for by close, which answers whether they landed', async () => {
    for (const lands of [true, false]) {
      const a = testStorage();
      let go = (): void => {};
      const gone = new Promise<void>((resolve, reject) => { go = lands ? resolve : () => reject(new Error('away')); });
      a.gate.ready = () => gone;
      const { store } = opened({ storage: a.storage });
      store.set('here', 1);
      store.setLayer('repo', undefined);
      let answer: boolean | undefined;
      void store.close().then((sent) => { answer = sent; });
      await settle();
      expect(answer).toBeUndefined();
      go();
      await settle();
      expect([answer, a.seen.live]).toEqual([lands, 0]);
    }
  });

  it('are read again on going back to it, however slow the save, from either form of the layer', async () => {
    const [a, b] = [testStorage({ here: 1 }), testStorage()];
    let go = (): void => {};
    const gone = new Promise<void>((resolve) => { go = resolve; });
    a.gate.ready = () => gone;
    const { store } = opened({ storage: a.storage });
    store.set('here', 2);
    store.setLayer('repo', { storage: b.storage });
    await settle();
    store.setLayer('repo', { storage: a.storage, readOnly: true });
    expect(store.get('here')).toBe(2);
    store.setLayer('repo', undefined);
    store.setLayer('repo', { storage: a.storage });
    expect([store.get('here'), a.held('here'), a.seen.reads]).toEqual([2, 1, 1]);
    store.set('here', 3);
    go();
    expect([await store.flush(), a.held('here'), a.seen.live]).toEqual([true, 3, 1]);
    store.setLayer('repo', { storage: b.storage });
    await settle();
    expect(a.seen.live).toBe(0);
  });
});

describe('a source that is not ready', () => {
  it('that fails to read says nothing until it can', async () => {
    const a = testStorage({ n: 1 });
    const { listSync } = a.storage;
    a.storage.listSync = () => { throw new Error('away'); };
    const { store, heard } = opened({ values: { n: 7 } }, { n: 5 });
    store.setLayer('repo', { storage: a.storage });
    expect([store.get('n'), heard]).toEqual([5, [told({ n: 5 })]]);
    a.storage.listSync = listSync;
    expect(await store.read()).toBe(true);
    expect([store.get('n'), heard[1]]).toEqual([1, [{ path: 'n', value: 1, origin: 'remote' }]]);
  });

  it('that cannot be read at once is read in time, and a write made before then lands', async () => {
    const a = testStorage({ n: 1, here: 2 });
    const { storage, land } = lateStorage(a.storage);
    const { store } = opened({ values: {} });
    store.setLayer('repo', { storage });
    store.set('here', 3);
    land();
    await store.whenRead();
    expect([store.get('n'), store.get('here'), warnings()]).toEqual([1, 3, []]);
    expect([await store.flush(), a.held('here')]).toEqual([true, 3]);
  });

  it('holds up neither whenRead nor read once it is replaced', async () => {
    const { storage } = lateStorage(testStorage().storage);
    for (const next of [undefined, { storage: testStorage({ n: 2 }).storage }]) {
      const { store } = opened({ storage });
      const both = Promise.all([store.whenRead(), store.read()]);
      store.setLayer('repo', next);
      expect((await both)[1]).toBe(true);
      expect(await store.flush()).toBe(true);
    }
  });

  it('still saves a write made to it once it is replaced and read', async () => {
    const a = testStorage({ here: 1 });
    const { storage, land } = lateStorage(a.storage);
    const { store } = opened({ storage });
    store.set('here', 2);
    store.setLayer('repo', undefined);
    expect(await store.flush()).toBe(false);
    land();
    await settle();
    expect([await store.flush(), a.held('here'), a.seen.live]).toEqual([true, 2, 0]);
  });
});

describe('what leaves the old source in place', () => {
  it.each<[string, () => PrefLayerSource]>([
    ['values that cannot be copied', () => ({ values: { n: () => 1 } })],
    ['a source of neither storage nor values', () => ({}) as PrefLayerSource],
    ['a source of both', () => ({ storage: testStorage().storage, values: {} }) as unknown as PrefLayerSource],
  ])('%s, and it throws', async (_, source) => {
    const a = testStorage({ n: 1 });
    const { store, heard } = opened({ storage: a.storage });
    await settle();
    expect(() => store.setLayer('repo', source())).toThrow();
    expect([store.get('n'), heard]).toEqual([1, []]);
    await a.peer.set('n', 2);
    await settle();
    store.set('here', 3);
    expect(heard).toEqual([[{ path: 'n', value: 2, origin: 'remote' }], told({ here: 3 })]);
    expect([await store.flush(), a.held('here')]).toEqual([true, 3]);
  });

  it('records the app\'s own code throws on, in a store of one layer, and it throws', async () => {
    registerPrefKind('test-odd', { check: (stored) => { if (stored === 'throw') throw new Error('app'); return stored; } });
    const [a, b] = [testStorage({ n: 1 }), testStorage({ odd: 'throw' })];
    const store = openPrefsSync(group({ n: number(), odd: { kind: 'test-odd', name: 'O', description: '', default: '' } }), { storage: a.storage, prefix: '' });
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => heard.push(changes));
    expect(() => store.setLayer('user', { storage: b.storage })).toThrow('app');
    await settle();
    expect([store.get('n'), heard, b.seen.live]).toEqual([1, [], 0]);
    store.set('n', 3);
    expect([heard, await store.flush(), a.held('n')]).toEqual([[told({ n: 3 })], true, 3]);
  });

  it('a name the store has no layer for, a closed store, and one made without open: it warns', async () => {
    const { store, heard } = opened({ values: { n: 1 } });
    store.setLayer('gone', { values: { n: 2 } });
    await store.close();
    store.setLayer('repo', { values: { n: 2 } });
    const bare = createPrefsStore(group({ n: number() }), createRecordCache({ storage: createMemoryAdapter(), prefix: '', initial: [['n', 1]] }));
    bare.setLayer('user', { values: { n: 2 } });
    expect([store.get('n'), bare.get('n'), heard]).toEqual([1, 1, []]);
    expect(warnings()).toEqual([expect.stringContaining('"gone"'), expect.stringContaining('closed'), expect.stringContaining('openPrefs')]);
  });
});
