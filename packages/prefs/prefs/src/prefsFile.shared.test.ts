import { afterEach, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefsSync } from './index';
import type { PrefsMigration } from './migrate';
import { FILE_TEST_MS, tempFile, type TempFile, until } from './prefsFile.fixture';
import { number } from './store.notices.fixture';

// Layers kept in one settings file, each under a prefix with a version of its own.

vi.setConfig({ testTimeout: FILE_TEST_MS });

let file: TempFile;
afterEach(() => {
  file.clean();
  vi.restoreAllMocks();
});

const M = { name: 'Settings', children: { m: number({ default: 1 }) } } as PrefGroup;

it('saves what one layer wrote though another in the file takes no write', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  file = tempFile('{"a.$version": 9, "b.$version": 0}');
  const storage = file.open();
  const store = openPrefsSync(M, { layers: [{ name: 'a', storage, prefix: 'a.' }, { name: 'b', storage, prefix: 'b.' }], writes: 'b' });
  store.set('m' as never, 1 as never, { layer: 'a' });
  store.set('m' as never, 2 as never, { layer: 'b' });
  expect(await store.close()).toBe(false);
  expect(file.json()).toEqual({ 'a.$version': 9, 'b.$version': 0, 'b.m': 2 });
});

it.each([0, 5])('a layer reads nothing of one under a longer prefix, at version %d', (version) => {
  const warn = vi.spyOn(console, 'warn');
  file = tempFile(JSON.stringify({ $version: 0, m: 3, 'app.$version': version, 'app.m': 4 }));
  const seen: string[][] = [];
  const migrate: PrefsMigration = (records) => { seen.push([...records.keys()]); records.set('m', 30); };
  const store = openPrefsSync(M, { storage: file.open(), prefix: '', migrations: [migrate] });
  expect([store.writable, store.get('m' as never), warn.mock.calls]).toEqual([true, 30, []]);
  expect(new Set(seen.flat())).toEqual(new Set(['m']));
});

it('a record goes from a layer when one under a longer prefix takes it, and comes back when that one goes', async () => {
  file = tempFile('{"m": 3, "app.m": 4}');
  const storage = file.open().amending('', () => []);
  const heard: unknown[] = [];
  const stop = storage.subscribe!('', (changes) => heard.push(...changes));
  file.write('{"m": 3, "app.m": 4, "app.$version": 0}');
  await until(() => heard.length > 0, 'the record to go');
  expect([heard.splice(0), storage.listSync('')]).toEqual([[['app.m', undefined]], [['m', 3]]]);
  file.write('{"m": 3, "app.m": 4}');
  await until(() => heard.length > 0, 'the record to come back');
  expect(heard).toEqual(expect.arrayContaining([['app.m', 4]]));
  stop();
});
