import { existsSync, rmSync } from 'node:fs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefs, openPrefsSync } from './open';
import { testStorage } from './openLayers.fixture';
import type { PrefsFileAdapter } from './prefsFile';
import { FILE_TEST_MS, GATES, pause, QUIET_MS, tempFile, type TempFile, TO_NOW, until } from './prefsFile.fixture';
import type { PrefChange, PrefsStore } from './store';
import { usePrefsStore } from './usePrefsStore';

vi.setConfig({ testTimeout: FILE_TEST_MS });

let files: TempFile[] = [];
let stores: PrefsStore<PrefGroup>[] = [];
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(async () => {
  await Promise.all(stores.map((store) => store.close()));
  for (const file of files) file.clean();
  files = [];
  stores = [];
  vi.restoreAllMocks();
});
const fileOf = (records?: object): TempFile => {
  const file = tempFile(records && text(records));
  files.push(file);
  return file;
};
const text = (records: object): string => `${JSON.stringify(records, null, 2)}\n`;
const storeOver = (storage: PrefsFileAdapter, more: { readOnly?: boolean; flags?: Record<string, unknown> } = {}): PrefsStore<PrefGroup> => {
  const store = openPrefsSync(GATES, {
    layers: [{ name: 'flags', values: more.flags ?? {} }, { name: 'machine', storage, canLock: true, readOnly: more.readOnly }], migrations: TO_NOW,
  }) as PrefsStore<PrefGroup>;
  stores.push(store);
  return store;
};
const heardBy = (store: PrefsStore<PrefGroup>): PrefChange[] => {
  const heard: PrefChange[] = [];
  store.subscribe((changes) => heard.push(...changes));
  return heard;
};
const warnings = (): string[] => warn.mock.calls.map(([said]: unknown[]) => String(said));

describe('a hand edit to a file a store writes', () => {
  it('values saved under an older $version are told of once, migrated, and written only with the next write', async () => {
    const file = fileOf({ $version: 2, 'gates.max': 40, 'gates.limit': 3 });
    const store = storeOver(file.open());
    const heard = heardBy(store);
    const edit = text({ $version: 0, max: 5, 'gates.limit': 3 });
    file.write(edit);
    await until(() => heard.length > 0, 'the edit');
    await pause(QUIET_MS);
    expect([heard, file.read()]).toEqual([[{ path: 'gates.max', value: 10, origin: 'remote' }], edit]);
    store.set('gates.limit', 6);
    await store.flush();
    expect(file.json()).toEqual({ $version: 2, 'gates.limit': 6, 'gates.max': 10 });
    expect(heard.slice(1)).toEqual([{ path: 'gates.limit', value: 6, origin: 'local' }]);
  });

  it('so are those saved right after a write of the same leaves', async () => {
    const file = fileOf();
    const store = storeOver(file.open());
    store.set('gates.max', 40);
    store.set('gates.limit', 3);
    await store.flush();
    const heard = heardBy(store);
    const edit = text({ $version: 1, 'gates.max': 5, 'gates.limit': 3 });
    file.write(edit);
    await until(() => heard.length > 0, 'the edit');
    await pause(QUIET_MS);
    expect([heard, file.read()]).toEqual([[{ path: 'gates.max', value: 10, origin: 'remote' }], edit]);
  });

  it('$version taken out makes the file current, and is not put back', async () => {
    const file = fileOf({ $version: 1, 'gates.max': 20, 'gates.limit': 3 });
    const store = storeOver(file.open());
    const heard = heardBy(store);
    expect(store.get('gates.max')).toBe(40);
    const edit = text({ 'gates.max': 20, 'gates.limit': 3 });
    file.write(edit);
    await until(() => heard.length > 0, 'the edit');
    await pause(QUIET_MS);
    expect([heard, file.read()]).toEqual([[{ path: 'gates.max', value: 20, origin: 'remote' }], edit]);

    store.set('gates.limit', 6);
    await store.flush();
    heard.length = 0;
    const again = text({ 'gates.max': 20, 'gates.limit': 6 });
    file.write(again);
    await pause(QUIET_MS);
    expect([heard, file.read(), store.get('gates.max')]).toEqual([[], again, 20]);
  });

  it('a deleted file is empty, and is not made again until the app writes', async () => {
    const file = fileOf({ $version: 2, 'gates.max': 40 });
    const store = storeOver(file.open());
    const heard = heardBy(store);
    rmSync(file.path);
    await until(() => heard.length > 0, 'the file to go');
    await pause(QUIET_MS);
    expect([heard, existsSync(file.path)]).toEqual([[{ path: 'gates.max', value: 10, origin: 'remote' }], false]);
    store.set('gates.limit', 6);
    await store.flush();
    expect(file.json()).toEqual({ $version: 2, 'gates.limit': 6 });
  });

  it('a change to $locks tells of the leaves it changes', async () => {
    const file = fileOf({ 'gates.max': 40, 'gates.limit': 3 });
    const store = storeOver(file.open(), { flags: { 'gates.max': 12 } });
    const heard = heardBy(store);
    file.write(text({ $locks: ['gates.max'], 'gates.max': 40, 'gates.limit': 3 }));
    await until(() => heard.length > 0, 'the lock');
    expect([heard, store.layers()[1]!.locks]).toEqual([[{ path: 'gates.max', value: 40, origin: 'remote' }], ['gates.max']]);
    heard.length = 0;
    file.write(text({ $version: 0, max: 20, 'gates.limit': 3 }));
    await until(() => heard.length > 0, 'the lock to go');
    expect([heard, store.layers()[1]!.locks]).toEqual([[{ path: 'gates.max', value: 12, origin: 'remote' }], []]);
  });

  it.each([true, false])('one to a record on its way to being migrated is not lost, watched: %s', async (watch) => {
    for (const [before, after] of [[{ $version: 1, 'gates.max': 20 }, { $version: 1, 'gates.max': 21 }], [{ $version: 0, max: 10 }, { $version: 0, max: 21 }]]) {
      const file = fileOf(before);
      const store = storeOver(file.open({ watch }));
      const heard = heardBy(store);
      store.set('gates.limit', 6);
      file.write(text(after!));
      await until(() => file.json()['gates.max'] === 42, 'the edit, migrated');
      expect(file.json()).toEqual({ $version: 2, 'gates.max': 42, 'gates.limit': 6 });
      expect([store.get('gates.max'), heard.at(-1)]).toEqual([42, { path: 'gates.max', value: 42, origin: 'remote' }]);
    }
  });

  it('one to a record beside those does not undo a reset on its way with them', async () => {
    const file = fileOf({ $version: 0, max: 10, mine: 1 });
    const store = storeOver(file.open({ watch: false }));
    store.reset('gates.max');
    file.write(text({ $version: 0, max: 10, mine: 2 }));
    await store.flush();
    await store.flush();
    expect([store.get('gates.max'), file.json()]).toEqual([10, { $version: 2, mine: 2 }]);
  });

  it.each([[{ $version: 3 }, 'version 3'], [{ $version: 'two' }, '"two"'], [{ $version: 2, 'gates.limit': { $at: 3, value: 1 } }, 'version 3']])('%j keeps the layer from saving while it is there, at open and later', async (change, why) => {
    const newer = text({ ...change, 'gates.max': 7 });
    const file = fileOf();
    file.write(newer);
    const opened = storeOver(file.open());
    expect([opened.get('gates.max'), opened.writable]).toEqual([7, false]);
    opened.set('gates.max', 8);
    expect([await opened.flush(), file.read(), opened.get('gates.max')]).toEqual([false, newer, 8]);
    expect(warnings().filter((said) => said.includes('machine') && said.includes(why))).toHaveLength(1);

    warn.mockClear();
    const reader = storeOver(file.open(), { readOnly: true });
    expect([reader.get('gates.max'), warnings().filter((said) => said.includes('machine') && said.includes(why)).length]).toEqual([7, 1]);

    const later = fileOf({ $version: 2, 'gates.max': 4 });
    const store = storeOver(later.open());
    later.write(newer);
    await until(() => !store.writable, 'the edit');
    store.set('gates.max', 8);
    expect([await store.flush(), later.read()]).toEqual([false, newer]);
  });
});

describe('a file no store has written to', () => {
  it('is left alone by setLayer, by a layer only read, and by a hook', async () => {
    const old = { $version: 1, 'gates.max': 20 };
    const [first, second, read, hooked] = [fileOf(old), fileOf(old), fileOf(old), fileOf(old)];
    const store = storeOver(first.open());
    store.setLayer('machine', { storage: second.open() });
    expect(store.get('gates.max')).toBe(40);
    store.setLayer('machine', undefined);
    await store.close();

    const reader = storeOver(read.open(), { readOnly: true });
    expect([reader.get('gates.max'), reader.layers()[1]!.writable]).toEqual([40, false]);
    const unversioned = fileOf({ 'gates.max': 20 });
    expect(storeOver(unversioned.open(), { readOnly: true }).get('gates.max')).toBe(20);

    const storage = hooked.open();
    const Max = (): string => String(usePrefsStore(GATES, { storage, prefix: '', migrations: TO_NOW }).get('gates.max'));
    expect(renderToString(createElement(Max))).toBe('40');
    await pause(QUIET_MS);
    for (const file of [first, second, read, hooked]) expect(file.read()).toBe(text(old));
    expect(unversioned.read()).toBe(text({ 'gates.max': 20 }));
  });

  it('a layer given one takes writes to it, with what was migrated', async () => {
    const file = fileOf({ $version: 1, 'gates.max': 20 });
    const store = openPrefsSync(GATES, { layers: [{ name: 'machine', storage: testStorage().storage }], migrations: TO_NOW }) as PrefsStore<PrefGroup>;
    stores.push(store);
    store.setLayer('machine', { storage: file.open() });
    store.set('gates.limit', 6);
    store.setLayer('machine', undefined);
    expect(await store.flush()).toBe(true);
    expect(file.json()).toEqual({ $version: 2, 'gates.max': 40, 'gates.limit': 6 });
  });
});

describe('a store over a file', () => {
  it('a write that changes nothing brings no migrated records with it', async () => {
    const file = fileOf({ $version: 1, 'gates.max': 20 });
    const store = storeOver(file.open());
    store.reset('gates.limit', { layer: 'machine' });
    expect(await store.flush()).toBe(true);
    expect(file.json()).toEqual({ $version: 1, 'gates.max': 20 });
  });

  it('locks made before the file could be read are put together with its own', async () => {
    const file = fileOf();
    file.write('{ "$locks": [');
    const store = storeOver(file.open());
    store.lock('gates.limit', { layer: 'machine' });
    store.unlock('gates.unseen', { layer: 'machine' });
    file.write(text({ $locks: ['gates.max', 'gates.unseen'] }));
    await store.whenRead();
    await until(() => file.json().$version === 2, 'the locks to be stored');
    expect(file.json()).toEqual({ $locks: ['gates.max', 'gates.limit'], $version: 2 });
    expect(store.layers()[1]!.locks).toEqual(['gates.max', 'gates.limit']);
  });

  it.each([true, false])('a lock and an unlock change the list the file holds as they land, watched: %s', async (watch) => {
    const file = fileOf({ $locks: ['gates.max', 'gates.unseen'] });
    const store = storeOver(file.open({ watch }));
    store.lock('gates.limit', { layer: 'machine' });
    store.unlock('gates.max', { layer: 'machine' });
    file.write(text({ $locks: ['gates.max', 'gates'] }));
    expect(await store.flush()).toBe(true);
    expect([file.json().$locks, store.layers()[1]!.locks]).toEqual([['gates', 'gates.limit'], ['gates', 'gates.limit']]);
    store.unlock('gates', { layer: 'machine' });
    expect(await store.flush()).toBe(true);
    expect([file.json().$locks, store.layers()[1]!.locks]).toEqual([['gates.limit'], ['gates.limit']]);
  });

  it('an unlock of the only lock leaves one a person added', async () => {
    const file = fileOf({ $locks: ['gates.max'] });
    const store = storeOver(file.open({ watch: false }));
    store.unlock('gates.max', { layer: 'machine' });
    file.write(text({ $locks: ['gates.max', 'gates.limit'] }));
    expect(await store.flush()).toBe(true);
    expect([file.json().$locks, store.layers()[1]!.locks]).toEqual([['gates.limit'], ['gates.limit']]);
  });

  it('a lock taken back by hand once it landed stays so when another is made', async () => {
    const file = fileOf({ 'gates.max': 1 });
    const store = storeOver(file.open({ watch: false }));
    store.lock('gates.max', { layer: 'machine' });
    await store.flush();
    file.write(text({ $locks: [], 'gates.max': 1 }));
    store.lock('gates.limit', { layer: 'machine' });
    expect(await store.flush()).toBe(true);
    expect([file.json().$locks, store.layers()[1]!.locks]).toEqual([['gates.limit'], ['gates.limit']]);
  });

  it('an unlock made as the file is deleted does not undo that lock made by hand later', async () => {
    const file = fileOf({ $locks: ['gates.max'] });
    const store = storeOver(file.open({ watch: false }));
    store.unlock('gates.max', { layer: 'machine' });
    rmSync(file.path);
    expect(await store.flush()).toBe(true);
    file.write(text({ $locks: ['gates.max'] }));
    store.lock('gates.limit', { layer: 'machine' });
    expect(await store.flush()).toBe(true);
    expect(file.json().$locks).toEqual(['gates.max', 'gates.limit']);
  });

  it('is watched only while a store is open over it, and its adapter is never closed', async () => {
    const file = fileOf({ 'gates.max': 40 });
    const storage = file.open();
    const close = vi.spyOn(storage, 'close');
    const store = await openPrefs(GATES, { storage, prefix: '' }) as PrefsStore<PrefGroup>;
    await store.close();
    expect(close).not.toHaveBeenCalled();
    const again = storeOver(storage);
    const heard = heardBy(again);
    file.write(text({ 'gates.max': 41 }));
    await until(() => heard.length > 0, 'the edit');
    expect(again.get('gates.max')).toBe(41);
  });

  it('two stores over one file by two adapters hear each other, migrations pending or not', async () => {
    const file = fileOf({ $version: 1, 'gates.max': 20 });
    const [one, two] = [storeOver(file.open()), storeOver(file.open())];
    const heard = heardBy(two);
    one.set('gates.limit', 6);
    two.set('gates.max', 50);
    await Promise.all([one.flush(), two.flush()]);
    await until(() => two.get('gates.limit') === 6 && one.get('gates.max') === 50, 'the other\'s write');
    expect(file.json()).toEqual({ $version: 2, 'gates.max': 50, 'gates.limit': 6 });
    expect(heard.filter(({ path }) => path === 'gates.max')).toEqual([{ path: 'gates.max', value: 50, origin: 'local' }]);
  });
});
