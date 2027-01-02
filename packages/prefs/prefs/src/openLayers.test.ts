import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncStorageAdapter } from '@weasel-js/storage';
import type { PrefsMigration } from './migrate';
import { openPrefs, openPrefsSync } from './open';
import type { PrefsOptions } from './openLayers';
import { lateStorage, settle, testStorage } from './openLayers.fixture';
import { autoRecord, stampRecord } from './stamp';
import type { PrefChange, PrefsStore } from './store';
import { group, number } from './store.notices.fixture';
import type { UsePrefsStoreOptions } from './usePrefsStore';

const SCHEMA = group({ n: number(), m: number({ auto: {} }) });
type SyncOptions = Parameters<typeof openPrefsSync>[1];

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());
const warnings = (): string[] => warn.mock.calls.map(([text]: unknown[]) => String(text));
const heardBy = (store: PrefsStore<typeof SCHEMA>): PrefChange[][] => {
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return heard;
};

describe('what a store is opened over', () => {
  it('storage and prefix alone are one layer named user', async () => {
    const { storage } = testStorage({ 'p.n': 4 });
    for (const store of [openPrefsSync(SCHEMA, { storage, prefix: 'p.' }), await openPrefs(SCHEMA, { storage, prefix: 'p.' })]) {
      expect([store.get('n'), store.layers()]).toEqual([4, [{ name: 'user', label: 'user', writable: true, locks: [] }]]);
      await store.close();
    }
  });

  it('layers are read nearest first, each from its own storage or values', () => {
    const user = testStorage({ n: 2, m: 3 });
    const store = openPrefsSync(SCHEMA, { layers: [
      { name: 'flags', label: 'Launch flags', values: { n: 1 } },
      { name: 'user', storage: user.storage },
      { name: 'shipped', values: { m: 9 }, locks: ['m'], canLock: true },
    ] });
    expect([store.get('n'), store.get('n', { layer: 'user' }), store.get('m'), store.origin('n').layer]).toEqual([1, 2, 9, 'flags']);
    expect(store.layers()).toEqual([
      { name: 'flags', label: 'Launch flags', writable: false, locks: [] },
      { name: 'user', label: 'user', writable: true, locks: [] },
      { name: 'shipped', label: 'shipped', writable: false, locks: ['m'] },
    ]);
  });

  it('values are copied, leave out what is undefined, and give no version or locks by their keys', () => {
    const value = { a: 1 };
    const values: Record<string, unknown> = { deep: value, n: undefined, m: 5, $version: 9, $locks: ['m'] };
    const schema = group({ n: number(), m: number(), deep: { kind: 'object', name: 'D', description: '', default: { a: 0 }, children: { a: number() } } as never });
    const store = openPrefsSync(schema, { layers: [{ name: 'flags', values, canLock: true }, { name: 'shipped', values: { n: 7 } }] }) as PrefsStore<typeof SCHEMA>;
    value.a = 2;
    values.m = 6;
    expect(store.values()).toEqual({ deep: { a: 1 }, n: 7, m: 5 });
    expect(store.layers()[0]!.locks).toEqual([]);
    expect(warnings()).toEqual([expect.stringContaining('$version'), expect.stringContaining('$locks')]);
  });

  const { storage, seen } = testStorage();
  const user = { name: 'user', storage };
  it.each<[string, object, RegExp]>([
    ['both forms', { storage, prefix: 'p.', layers: [user] }, /`storage`.*`layers`/],
    ['writes with storage and prefix', { storage, prefix: 'p.', writes: 'user', migrations: [() => {}] }, /`storage`.*`layers`/],
    ['neither form', {}, /`storage`.*`layers`/],
    ['no layers', { layers: [] }, /no layers/],
    ['two layers of one name', { layers: [user, { name: 'user', values: {} }] }, /two layers named "user"/],
    ['two writable layers with no writes, naming them', { layers: [user, { name: 'project', storage, prefix: 'q.' }] }, /user, project/],
    ['writes naming no layer', { layers: [user], writes: 'gone' }, /"gone"/],
    ['writes naming fixed values', { layers: [user, { name: 'flags', values: {} }], writes: 'flags' }, /"flags"/],
    ['writes naming a read-only layer', { layers: [user, { name: 'file', storage, readOnly: true }], writes: 'file' }, /"file"/],
    ['a layer of storage and values', { layers: [{ ...user, values: {} }] }, /"user"/],
    ['a layer of neither', { layers: [{ name: 'user' }] }, /"user"/],
  ])('%s throw, with nothing opened', async (_, given, text) => {
    expect(() => openPrefsSync(SCHEMA, given as SyncOptions)).toThrow(text);
    await expect(openPrefs(SCHEMA, given as PrefsOptions)).rejects.toThrow(text);
    expect(seen).toEqual({ reads: 0, live: 0, writes: 0 });
  });

  it('the types take what extends PrefsOptions, and refuse `writes` or `layers` beside storage', () => {
    interface Own extends PrefsOptions { storage: SyncStorageAdapter; extra: string }
    interface OwnHook extends UsePrefsStoreOptions { extra: string }
    const own: Own & OwnHook = { storage, prefix: 'p.', extra: '' };
    expect(openPrefsSync(SCHEMA, own).get('n')).toBe(0);
    // @ts-expect-error `writes` names one of `layers`
    expect(() => openPrefsSync(SCHEMA, { storage, prefix: 'p.', writes: 'user' })).toThrow();
    // @ts-expect-error one form or the other
    expect(() => openPrefsSync(SCHEMA, { storage, prefix: 'p.', layers: [user] })).toThrow();
  });

  it('openPrefsSync refuses a layer for writes that cannot be read at once, by its name', async () => {
    const store = testStorage();
    const { storage: late } = lateStorage(store.storage);
    const layers = [{ name: 'near', storage: store.storage, readOnly: true }, { name: 'server', storage: late }];
    expect(() => openPrefsSync(SCHEMA, { layers })).toThrow(/"server"/);
    expect(store.seen).toEqual({ reads: 0, live: 0, writes: 0 });
  });

  it('a throw from the app\'s own code releases every adapter opened', async () => {
    const [near, user, bad] = [testStorage(), testStorage(), testStorage()];
    bad.storage.listSync = () => [['n', { f: () => 1 }]];
    bad.storage.list = async () => bad.storage.listSync('');
    const layers = [{ name: 'near', storage: near.storage, readOnly: true }, { name: 'user', storage: user.storage }];
    const lineage = { where: { parentOf: () => undefined, subscribe: () => { throw new Error('app'); } } };
    const migrating = { layers: [...layers, { name: 'bad', storage: bad.storage }], writes: 'user', migrations: [() => {}] };
    expect(() => openPrefsSync(SCHEMA, { layers, lineage })).toThrow('app');
    expect(() => openPrefsSync(SCHEMA, migrating)).toThrow();
    await expect(openPrefs(SCHEMA, { layers, lineage })).rejects.toThrow('app');
    await expect(openPrefs(SCHEMA, migrating)).rejects.toThrow();
    await settle();
    expect([near, user, bad].map(({ seen }) => seen.live)).toEqual([0, 0, 0]);
  });
});

describe('migrating layers', () => {
  /** 0 to 1 doubles `n`, and 1 to 2 renames `old` to `m`. */
  const migrations: PrefsMigration[] = [
    (records) => { if (records.has('n')) records.set('n', (records.get('n') as number) * 2); },
    (records, auto) => {
      if (records.has('old')) records.set('m', records.get('old'));
      records.delete('old');
      if (auto?.delete('old')) auto.add('m');
    },
  ];

  it('each layer migrates from its own version', async () => {
    const project = testStorage({ $version: 1, n: 1, old: 2 });
    const user = testStorage({ n: 5 });
    const store = openPrefsSync(SCHEMA, {
      layers: [
        { name: 'flags', values: { n: 3 }, version: 0 },
        { name: 'project', storage: project.storage },
        { name: 'user', storage: user.storage },
        { name: 'shipped', values: { n: 7, old: 8 } },
      ],
      writes: 'user', migrations,
    });
    expect(['flags', 'project', 'user', 'shipped'].map((layer) => [store.get('n', { layer }), store.get('m', { layer })]))
      .toEqual([[6, 2], [1, 2], [10, 0], [7, 0]]);
    expect(await store.flush()).toBe(true);
    expect([project.held('n'), project.held('m'), project.backing.has('old'), project.backing.get('$version')]).toEqual([1, 2, false, 2]);
    expect([user.held('n'), user.backing.get('$version')]).toEqual([10, 2]);
  });

  it('a read-only one migrates in memory, its storage untouched, and hears other writers at migrated values', async () => {
    const file = testStorage({ n: 1, old: 2 });
    const store = await openPrefs(SCHEMA, {
      layers: [{ name: 'file', storage: file.storage, readOnly: true }, { name: 'user', storage: testStorage().storage }], migrations,
    });
    const heard = heardBy(store);
    expect([store.get('n'), store.get('m')]).toEqual([2, 2]);
    await file.peer.set('n', 4);
    await settle();
    await file.peer.set('old', 6);
    await settle();
    await file.peer.set('old', autoRecord(1));
    await settle();
    const remote = (path: string, value: unknown) => [{ path, value, origin: 'remote' }];
    expect(heard).toEqual([remote('n', 8), remote('m', 6), remote('m', undefined)]);
    expect([store.get('n'), store.isAuto('m')]).toEqual([8, true]);
    store.set('n', 3);
    expect([await store.flush(), file.seen.writes, [...file.backing.keys()]]).toEqual([true, 0, ['n', 'old']]);
    await store.close();
    expect(file.seen.live).toBe(0);
  });

  it('a change another writer makes in a read-only layer that migrates to the same is not told', async () => {
    const file = testStorage({ n: 1 });
    const store = openPrefsSync(SCHEMA, { layers: [{ name: 'file', storage: file.storage, readOnly: true }, { name: 'user', values: {} }], migrations });
    const heard = heardBy(store);
    await file.peer.set('n', stampRecord(2, 2));
    await settle();
    expect([heard, store.get('n')]).toEqual([[], 2]);
  });

  it.each<[string, Record<string, unknown>]>([
    ['a newer one', { $version: 9, n: 4 }],
    ['one a migration throws on', { $version: 1, n: 4, boom: 1 }],
  ])('%s stops saving alone', async (_, records) => {
    const project = testStorage(records);
    const user = testStorage({ n: 1 });
    const throwing: PrefsMigration[] = [() => {}, (given) => { if (given.has('boom')) throw new Error('boom'); }];
    const store = openPrefsSync(SCHEMA, {
      layers: [{ name: 'project', storage: project.storage }, { name: 'user', storage: user.storage }], writes: 'user', migrations: throwing,
    });
    expect([store.writable, store.layers().map(({ writable }) => writable), store.get('n')]).toEqual([true, [false, true], 4]);
    store.set('m', 3);
    store.set('n', 5, { layer: 'project' });
    await store.flush();
    expect([user.held('m'), project.held('n')]).toEqual([3, 4]);
  });
});

describe('a layer that cannot be read at once', () => {
  const opened = (records: Record<string, unknown>) => {
    const server = testStorage(records);
    const { storage, land } = lateStorage(server.storage);
    const user = testStorage({ m: 1 });
    const store = openPrefsSync(SCHEMA, { layers: [{ name: 'server', storage }, { name: 'user', storage: user.storage }], writes: 'user' });
    return { server, user, land, store, heard: heardBy(store) };
  };

  it('says nothing until it is read, then subscribers hear the leaves that changed', async () => {
    const { store, land, heard } = opened({ n: 3 });
    expect([store.get('n'), store.layers()[0]!.writable]).toEqual([0, false]);
    await settle();
    expect([heard, warnings()]).toEqual([[], []]);
    land();
    await store.whenRead();
    expect([store.get('n'), heard, store.layers()[0]!.writable]).toEqual([3, [[{ path: 'n', value: 3, origin: 'remote' }]], true]);
    expect(warnings()).toEqual([]);
  });

  it('saves a write made to it before then', async () => {
    const { server, store, land } = opened({ n: 3, m: 4 });
    store.set('n', 9, { layer: 'server' });
    land();
    await store.whenRead();
    expect([store.get('n'), store.get('m')]).toEqual([9, 4]);
    expect([await store.flush(), server.held('n')]).toEqual([true, 9]);
  });

  it('whenRead, read, and flush wait for every layer, and close closes each', async () => {
    const { server, user, store, land } = opened({});
    const done: string[] = [];
    void store.whenRead().then(() => done.push('whenRead'));
    void store.read().then((read) => done.push(`read ${read}`));
    await settle();
    expect([done, store.writable]).toEqual([[], true]);
    land();
    await settle();
    expect(done.sort()).toEqual(['read true', 'whenRead']);
    store.set('n', 1, { layer: 'server' });
    store.set('m', 2, { layer: 'user' });
    server.gate.ready = async () => { throw new Error('away'); };
    expect([await store.flush(), user.held('m')]).toEqual([false, 2]);
    server.gate.ready = async () => {};
    store.set('m', 3, { layer: 'user' });
    expect([await store.close(), server.held('n'), user.held('m')]).toEqual([true, 1, 3]);
    expect([server.seen.live, user.seen.live, store.writable]).toEqual([0, 0, false]);
  });

  it('openPrefs awaits them all', async () => {
    const [a, b] = [testStorage({ n: 1 }), testStorage({ m: 2 })];
    const [near, far] = [lateStorage(a.storage), lateStorage(b.storage)];
    let store: PrefsStore<typeof SCHEMA> | undefined;
    const opening = openPrefs(SCHEMA, { layers: [{ name: 'near', storage: near.storage }, { name: 'far', storage: far.storage }], writes: 'far' });
    void opening.then((opened) => { store = opened; });
    near.land();
    await settle();
    expect(store).toBeUndefined();
    far.land();
    expect((await opening).values()).toEqual({ n: 1, m: 2 });
  });

  it('writable is of the layer writes names', async () => {
    const [near, far] = [testStorage({ $version: 4 }), testStorage()];
    const layers = [{ name: 'near', storage: near.storage }, { name: 'far', storage: far.storage }];
    expect(openPrefsSync(SCHEMA, { layers, writes: 'far' }).writable).toBe(true);
    expect(openPrefsSync(SCHEMA, { layers, writes: 'near' }).writable).toBe(false);
    expect(openPrefsSync(SCHEMA, { layers: [{ name: 'only', values: {} }] }).writable).toBe(false);
  });
});

it('two layers over one storage and prefix hear each other', () => {
  const { storage } = testStorage({ n: 1 });
  const store = openPrefsSync(SCHEMA, { layers: [{ name: 'file', storage, readOnly: true }, { name: 'user', storage }] });
  const heard = heardBy(store);
  store.set('n', 2, { layer: 'user' });
  expect([store.get('n'), store.get('n', { layer: 'user' })]).toEqual([2, 2]);
  expect(heard.flat().filter(({ path }) => path === 'n').map(({ value }) => value)).toEqual([2]);
});

it.each([false, true])('keeps a shared reader live after a writer stops (newer at open: %s)', async (newerAtOpen) => {
  const file = testStorage({ $version: newerAtOpen ? 2 : 1, n: stampRecord(4, 1) });
  const store = openPrefsSync(SCHEMA, {
    layers: [{ name: 'file', storage: file.storage, readOnly: true }, { name: 'user', storage: file.storage }],
    migrations: [() => {}],
  });
  if (!newerAtOpen) await file.peer.set('$version', 2);
  expect(store.writable).toBe(false);
  await file.peer.set('n', stampRecord(7, 2));
  await settle();
  expect(store.get('n', { layer: 'file' })).toBe(7);
  await store.close();
  expect(file.seen.live).toBe(0);
});

it.each(['none', 'near', 'far'] as const)('announces shared record changes once with %s read-only', async (readOnly) => {
  const { storage, peer } = testStorage({ n: 8 });
  const layers = [
    { name: 'near', storage, readOnly: readOnly === 'near' },
    { name: 'far', storage, readOnly: readOnly === 'far' },
  ];
  const store = openPrefsSync(SCHEMA, { layers, writes: readOnly === 'near' ? 'far' : 'near' });
  await store.flush();
  const heard = heardBy(store);

  await peer.delete('n');
  await settle();
  expect(heard.flat().filter(({ path }) => path === 'n')).toHaveLength(1);

  heard.length = 0;
  await peer.set('n', 8);
  await settle();
  expect(heard.flat().filter(({ path }) => path === 'n')).toHaveLength(1);
});
