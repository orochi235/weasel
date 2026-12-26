import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefs, openPrefsSync } from './open';
import type { PrefsMigration } from './migrate';
import { FILE_TEST_MS, GATES, pause, QUIET_MS, tempFile, type TempFile, TO_NOW, until } from './prefsFile.fixture';
import type { PrefsFileAdapter } from './prefsFile';
import type { PrefChange, PrefsStore } from './store';

vi.setConfig({ testTimeout: FILE_TEST_MS });

let files: TempFile[] = [];
let stores: PrefsStore<PrefGroup>[] = [];
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(async () => {
  await Promise.all(stores.map((store) => store.close()));
  for (const file of files) file.clean();
  files = [];
  stores = [];
  vi.restoreAllMocks();
});
const fileOf = (text?: string, name?: string): TempFile => {
  const file = tempFile(text, name);
  files.push(file);
  return file;
};
const layersOver = (storage: PrefsFileAdapter, migrations: readonly PrefsMigration[], flags: Record<string, unknown> = {}) =>
  ({ layers: [{ name: 'flags', values: flags }, { name: 'machine', storage, canLock: true }], migrations });
const storeOver = (storage: PrefsFileAdapter, migrations = TO_NOW, flags?: Record<string, unknown>): PrefsStore<PrefGroup> => {
  const store = openPrefsSync(GATES, layersOver(storage, migrations, flags)) as PrefsStore<PrefGroup>;
  stores.push(store);
  return store;
};
const heardBy = (store: PrefsStore<PrefGroup>): PrefChange[] => {
  const heard: PrefChange[] = [];
  store.subscribe((changes) => heard.push(...changes));
  return heard;
};
const pretty = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const EXAMPLE = '{ "$version": 2, "$locks": ["gates.max"], "gates.max": 40, "gates.unseen": { "$by": "where", "$in": { "weasel": 0.5 } } }\n';

describe('a layer in a file', () => {
  it('reads flat paths and plain values', async () => {
    const file = fileOf(EXAMPLE);
    const layers = layersOver(file.open(), TO_NOW, { 'gates.max': 12 });
    for (const store of [openPrefsSync(GATES, layers), await openPrefs(GATES, layers)]) {
      expect(store.get('gates.max')).toBe(40);
      expect(store.get('gates.unseen', { at: { where: 'weasel' } })).toBe(0.5);
      expect(store.get('gates.unseen')).toBe(1);
      expect(store.layers()[1]).toEqual({ name: 'machine', label: 'machine', writable: true, locks: ['gates.max'] });
      expect(store.blocked('gates.max', { layer: 'flags' })).toBeDefined();
      await store.close();
    }
    expect(file.read()).toBe(EXAMPLE);
  });

  it("writes plain values, keeping the order and the keys it doesn't know", async () => {
    const text = `{
    "mine": { "b": [1, 2], "a": 1.50 },
    "gates.unseen": 0.5,
    "$version": 2,
    "10": "ten",
    "gates.max": 40,

    "last": 12345678901234567890
}`;
    const file = fileOf(text);
    const store = storeOver(file.open());
    store.set('gates.max', 41);
    store.reset('gates.unseen', { layer: 'machine' });
    store.set('gates.limit', 6);
    store.lock('gates.limit', { layer: 'machine' });
    expect(await store.flush()).toBe(true);
    expect(file.read()).toBe(`{
    "mine": { "b": [1, 2], "a": 1.50 },
    "$version": 2,
    "10": "ten",
    "gates.max": 41,

    "last": 12345678901234567890,
    "gates.limit": 6,
    "$locks": [
        "gates.limit"
    ]
}
`);
  });

  it('no $version is current', () => {
    const migrate = vi.fn(TO_NOW[0]!);
    const migrations = [migrate, TO_NOW[1]!];
    const now = storeOver(fileOf('{ "gates.max": 40, "$locks": ["gates.max"] }').open(), migrations, { 'gates.max': 1 });
    expect([now.get('gates.max'), migrate.mock.calls.length]).toEqual([40, 0]);
    const old = storeOver(fileOf('{ "$version": 0, "max": 20, "$locks": ["max"] }').open(), migrations, { 'gates.max': 1 });
    expect([old.get('gates.max'), old.layers()[1]!.locks]).toEqual([40, ['gates.max']]);
  });

  it('opening never writes', async () => {
    const text = '{"$version": 1, "gates.max": 20, "$locks": ["gates.unseen"], "mine": 1}';
    const file = fileOf(text);
    const before = statSync(file.path);
    const storage = file.open();
    const opened = [
      openPrefsSync(GATES, layersOver(storage, TO_NOW)), await openPrefs(GATES, layersOver(storage, TO_NOW)),
      openPrefsSync(GATES, { storage, prefix: '', migrations: TO_NOW }),
    ];
    for (const store of opened) {
      expect(store.get('gates.max')).toBe(40);
      await store.flush();
      await store.close();
    }
    const after = statSync(file.path);
    expect([file.read(), after.mtimeMs, after.ino]).toEqual([text, before.mtimeMs, before.ino]);

    const store = storeOver(storage);
    store.set('gates.limit', 6);
    await store.flush();
    expect(file.json()).toEqual({ $version: 2, 'gates.max': 40, $locks: ['gates.unseen'], mine: 1, 'gates.limit': 6 });
  });

  it('a missing file is empty and is made by the first write', async () => {
    const file = fileOf();
    const path = join(file.directory, 'config', 'app', 'prefs.json');
    const store = storeOver(file.open({}, path));
    expect([store.get('gates.max'), store.writable, existsSync(join(file.directory, 'config'))]).toEqual([10, true, false]);
    store.set('gates.max', 4);
    expect(await store.flush()).toBe(true);
    expect(readFileSync(path, 'utf8')).toBe(pretty({ $version: 2, 'gates.max': 4 }));
  });

  it("a file that doesn't parse at open is unread", async () => {
    const file = fileOf('{ "gates.max": 4');
    const store = storeOver(file.open());
    expect([store.get('gates.max'), store.writable]).toEqual([10, false]);
    store.set('gates.limit', 6);
    expect(await store.flush()).toBe(false);
    expect(file.read()).toBe('{ "gates.max": 4');
    const heard = heardBy(store);
    file.write('{ "$version": 1, "gates.max": 4 }');
    await until(() => heard.some(({ path }) => path === 'gates.max'), 'the file to be read');
    expect([store.get('gates.max'), store.get('gates.limit')]).toEqual([8, 6]);
    expect(await store.flush()).toBe(true);
    expect(file.json()).toEqual({ $version: 2, 'gates.max': 8, 'gates.limit': 6 });
  });

  it('one that stops parsing while open keeps the last good values', async () => {
    const file = fileOf(pretty({ $version: 2, 'gates.max': 4, 'gates.unseen': 2 }));
    const store = storeOver(file.open());
    const heard = heardBy(store);
    file.write('{ "$version": 2, "gates.max": 5, "gates.un');
    await pause(QUIET_MS);
    expect([heard, store.get('gates.max'), store.get('gates.unseen')]).toEqual([[], 4, 2]);

    store.set('gates.limit', 6);
    expect(await store.flush()).toBe(false);
    expect(file.read()).toBe('{ "$version": 2, "gates.max": 5, "gates.un');
    expect(store.get('gates.limit')).toBe(6);

    file.write(pretty({ $version: 2, 'gates.max': 5, 'gates.unseen': 2 }));
    await until(() => file.json()['gates.limit'] === 6, 'the write that waited');
    expect(file.json()).toEqual({ $version: 2, 'gates.max': 5, 'gates.unseen': 2, 'gates.limit': 6 });
    await until(() => store.get('gates.max') === 5, 'the edit');
  });

  it('a hand edit while open reaches subscribers', async () => {
    const file = fileOf(pretty({ $version: 2, 'gates.max': 4 }));
    const store = storeOver(file.open());
    const heard = heardBy(store);
    file.write(pretty({ $version: 2, 'gates.max': 5 }));
    await until(() => heard.length > 0, 'the edit');
    expect(heard).toEqual([{ path: 'gates.max', value: 5, origin: 'remote' }]);

    heard.length = 0;
    store.set('gates.limit', 6);
    await store.flush();
    await pause(QUIET_MS);
    expect(heard).toEqual([{ path: 'gates.limit', value: 6, origin: 'local' }]);
  });

  it("a lock file left by a dead process is taken over; a live one's is waited for", async () => {
    const file = fileOf(pretty({ $version: 2 }));
    const lock = `${file.path}.lock`;
    const storage = file.open();
    writeFileSync(lock, execFileSync(process.execPath, ['-p', 'process.pid'], { encoding: 'utf8' }).trim());
    await storage.set('mine', 1);
    expect([file.json(), existsSync(lock)]).toEqual([{ $version: 2, mine: 1 }, false]);

    // The process that started this one, or `launchd`: alive, and not this one.
    writeFileSync(lock, String(process.ppid));
    let landed = false;
    const write = storage.set('mine', 2).then(() => { landed = true; });
    await pause(QUIET_MS);
    expect([landed, file.json(), readFileSync(lock, 'utf8')]).toEqual([false, { $version: 2, mine: 1 }, String(process.ppid)]);
    rmSync(lock);
    await write;
    expect([file.json(), existsSync(lock)]).toEqual([{ $version: 2, mine: 2 }, false]);
  });

  it('an infinity round-trips', async () => {
    const file = fileOf();
    const store = storeOver(file.open());
    store.set('gates.limit', Infinity);
    await store.flush();
    expect(file.json()).toEqual({ $version: 2, 'gates.limit': 'Infinity' });
    expect(storeOver(file.open()).get('gates.limit')).toBe(Infinity);
  });
});
