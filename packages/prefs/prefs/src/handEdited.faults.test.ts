/** Faults a person's edit puts in a file, which last until it takes them out, and edits a write finds as it is made. */
import { rmSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import type { PrefsMigration } from './migrate';
import { openPrefs, openPrefsSync } from './open';
import type { PrefsFileAdapter } from './prefsFile';
import { FILE_TEST_MS, GATES, pause, QUIET_MS, tempFile, type TempFile, TO_NOW, until } from './prefsFile.fixture';
import type { PrefChange, PrefsStore } from './store';

vi.setConfig({ testTimeout: FILE_TEST_MS });
/** The text of every settings file written by a store. */
const placed = vi.hoisted((): string[] => []);
vi.mock('node:fs', async (original) => {
  const fs = await original<typeof import('node:fs')>();
  return {
    ...fs,
    renameSync: (...args: Parameters<typeof fs.renameSync>) => {
      placed.push(fs.readFileSync(args[0], 'utf8'));
      fs.renameSync(...args);
    },
  };
});

let files: TempFile[] = [];
let stores: PrefsStore<PrefGroup>[] = [];
let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(async () => {
  await Promise.all(stores.map((store) => store.close()));
  for (const file of files) file.clean();
  files = [];
  stores = [];
  placed.length = 0;
  vi.restoreAllMocks();
});
const text = (records: object): string => `${JSON.stringify(records, null, 2)}\n`;
const fileOf = (records?: object): TempFile => {
  const file = tempFile(records && text(records));
  files.push(file);
  return file;
};
/** `TO_NOW`, refusing what a person typed where it should be a number. */
const STRICT: readonly PrefsMigration[] = [TO_NOW[0]!, (records, ...more) => {
  if (typeof (records.get('gates.max') ?? 0) !== 'number') throw new Error('no number');
  TO_NOW[1]!(records, ...more);
}];
const storeOver = (storage: PrefsFileAdapter, readOnly = false): PrefsStore<PrefGroup> => {
  const store = openPrefsSync(GATES, { layers: [{ name: 'machine', storage, canLock: true, readOnly }], migrations: STRICT }) as PrefsStore<PrefGroup>;
  stores.push(store);
  return store;
};
const heardBy = (store: PrefsStore<PrefGroup>): PrefChange[] => {
  const heard: PrefChange[] = [];
  store.subscribe((changes) => heard.push(...changes));
  return heard;
};
/** What was warned of the layer, not of a write that is to be tried again. */
const faults = (): string[] => warn.mock.calls.map(([said]: unknown[]) => String(said)).filter((said: string) => said.includes('"machine"'));

const FAULTS: [object, string][] = [
  [{ $version: '2', 'gates.max': 7 }, '"2"'],
  [{ $version: 1.5, 'gates.max': 7 }, '1.5'],
  [{ $version: 3, 'gates.max': 7 }, 'version 3'],
  [{ $version: 2, 'gates.max': 7, 'gates.unseen': { $at: 3, value: 1 } }, 'version 3'],
  [{ $version: 1, 'gates.max': 'seven' }, 'the migration threw'],
];

describe('a fault in a file a person edits', () => {
  it.each(FAULTS)('%j lasts as long as it is there: the values before it stand, and writes wait', async (faulty, why) => {
    const file = fileOf({ $version: 2, 'gates.max': 4, 'gates.unseen': 5 });
    const store = storeOver(file.open());
    const heard = heardBy(store);
    for (const round of [1, 2]) {
      heard.length = 0;
      warn.mockClear();
      file.write(text(faulty));
      await until(() => !store.writable, 'the fault');
      const again = text({ ...faulty, mine: round });
      file.write(again);
      await pause(QUIET_MS);
      expect([heard, store.get('gates.max'), store.get('gates.unseen')]).toEqual([[], round === 1 ? 4 : 9, 5]);
      expect([faults().length, faults()[0]]).toEqual([1, expect.stringContaining(why)]);

      store.set('gates.limit', round);
      expect([await store.flush(), store.get('gates.limit'), file.read()]).toEqual([false, round, again]);

      heard.length = 0;
      const max = round === 1 ? 9 : 11;
      file.write(text({ $version: 2, 'gates.max': max, 'gates.unseen': 5 }));
      await until(() => heard.length > 0, 'the correction');
      expect([heard, store.writable]).toEqual([[{ path: 'gates.max', value: max, origin: 'remote' }], true]);
      await until(() => file.json()['gates.limit'] === round, 'the write that waited');
      expect(file.json()).toEqual({ $version: 2, 'gates.max': max, 'gates.unseen': 5, 'gates.limit': round });
      expect(faults()).toHaveLength(1);
    }
  });

  it.each(FAULTS)('%j at open is read as it is until it is put right', async (faulty, why) => {
    const file = fileOf(faulty);
    const [store, reader] = [storeOver(file.open()), storeOver(file.open(), true)];
    const max = (faulty as Record<string, unknown>)['gates.max'] === 7 ? 7 : 10;
    expect([store.get('gates.max'), store.writable, reader.get('gates.max')]).toEqual([max, false, max]);
    expect(faults().filter((said) => said.includes(why))).toHaveLength(2);
    store.reset('gates.unseen');
    store.set('gates.limit', 6);
    expect([await store.flush(), file.read()]).toEqual([false, text(faulty)]);
    const heard = heardBy(reader);
    file.write(text({ $version: 1, 'gates.max': 4, 'gates.unseen': 5 }));
    await until(() => heard.length >= 2 && file.json()['gates.limit'] === 6, 'the correction');
    // What the store knew to reset was there in one of them alone.
    const unseen = 'gates.unseen' in faulty ? {} : { 'gates.unseen': 5 };
    expect(file.json()).toEqual({ $version: 2, 'gates.max': 8, 'gates.limit': 6, ...unseen });
    expect([store.get('gates.max'), store.writable, reader.get('gates.max')]).toEqual([8, true, 8]);
  });

  it('another kind of fault in its place is warned of too', async () => {
    const file = fileOf({ $version: 2, 'gates.max': 4 });
    storeOver(file.open());
    file.write(text({ $version: 'two' }));
    await until(() => faults().length === 1, 'the first');
    file.write(text({ $version: 5 }));
    await until(() => faults().length === 2, 'the second');
    expect(faults()[1]).toContain('version 5');
  });

  it('one put right that only the next write finds lets that write through', async () => {
    const file = fileOf({ $version: 2, 'gates.max': 4 });
    const storage = file.open({ watch: false });
    const store = storeOver(storage);
    file.write(text({ $version: 'two', 'gates.max': 5 }));
    storage.listSync('');
    store.set('gates.limit', 6);
    expect([await store.flush(), store.get('gates.max')]).toEqual([false, 4]);
    file.write(text({ $version: 1, 'gates.max': 5 }));
    expect([await store.flush(), store.get('gates.max'), store.writable]).toEqual([true, 10, true]);
    expect(file.json()).toEqual({ $version: 2, 'gates.max': 10, 'gates.limit': 6 });
  });

  it.each([true, false])('locks made while it lasts are put together with those in the file once it is put right, heard of: %s', async (isHeard) => {
    const file = fileOf({ $version: 3, $locks: ['gates.max', 'gates.unseen'] });
    const storage = file.open({ watch: false });
    const store = storeOver(storage);
    store.lock('gates.limit', { layer: 'machine' });
    store.unlock('gates.unseen', { layer: 'machine' });
    file.write(text({ $version: 1, $locks: ['gates.max', 'gates.unseen', 'gates'] }));
    if (isHeard) storage.listSync('');
    await until(() => { void store.flush(); return file.json().$version === 2; }, 'the locks to land');
    expect(new Set(file.json().$locks as string[])).toEqual(new Set(['gates.max', 'gates', 'gates.limit']));
    expect(new Set(store.layers()[0]!.locks)).toEqual(new Set(['gates.max', 'gates', 'gates.limit']));
  });

  it.each([false, true])('no file written once it is put right lacks a lock saved with it, a write being on its way: %s', async (isOnItsWay) => {
    const file = fileOf({ $version: 3, $locks: ['gates.max', 'gates.unseen'] });
    const storage = file.open({ watch: false });
    const store = storeOver(storage);
    store.lock('gates.limit', { layer: 'machine' });
    // Held by a process that is alive, so that the write waits, and finds the file put right.
    const lock = `${file.path}.lock`;
    if (isOnItsWay) writeFileSync(lock, String(process.ppid));
    const sent = store.flush();
    if (isOnItsWay) await pause(100);
    else expect(await sent).toBe(false);
    file.write(text({ $version: 2, $locks: ['gates.max', 'gates.unseen', 'gates'] }));
    storage.listSync('');
    if (isOnItsWay) rmSync(lock);
    await until(() => (file.json().$locks as string[]).includes('gates.limit'), 'the locks to land');
    await sent;
    await store.flush();
    expect(placed.map((each) => (JSON.parse(each).$locks as string[]).sort())).toEqual([['gates', 'gates.limit', 'gates.max', 'gates.unseen']]);
  });
});

describe('a hand edit the store has not seen when it writes', () => {
  it('that takes out the new name of a leaf is read by the old one', async () => {
    const file = fileOf({ $version: 2, 'gates.max': 9, max: { $at: 0, value: 3 } });
    const store = storeOver(file.open({ watch: false }));
    expect(store.get('gates.max')).toBe(9);
    store.set('gates.limit', 6);
    file.write(text({ $version: 0, max: 2 }));
    await store.flush();
    expect([store.get('gates.max'), file.json()]).toEqual([4, { $version: 2, 'gates.max': 4, 'gates.limit': 6 }]);
  });

  it('is migrated by the write that finds it', async () => {
    const file = fileOf({ $version: 0, max: 3, mine: 1 });
    const store = storeOver(file.open({ watch: false }));
    const heard = heardBy(store);
    store.set('gates.limit', 6);
    file.write(text({ $version: 1, 'gates.max': 5, mine: 2 }));
    await store.flush();
    expect(file.json()).toEqual({ $version: 2, 'gates.max': 10, mine: 2, 'gates.limit': 6 });
    expect(heard).toEqual([{ path: 'gates.limit', value: 6, origin: 'local' }, { path: 'gates.max', value: 10, origin: 'remote' }]);
  });

  it('is lost to a reset of the same leaf, whatever name it was saved under', async () => {
    const file = fileOf({ $version: 2, 'gates.max': 9 });
    const store = storeOver(file.open({ watch: false }));
    store.reset('gates.max');
    file.write(text({ $version: 0, max: 2 }));
    await store.flush();
    expect([store.get('gates.max'), file.json()]).toEqual([10, { $version: 2 }]);
  });

  it('a subscriber\'s write as an old name is read back loses nothing', async () => {
    const file = fileOf();
    const storage = file.open({ watch: false });
    const store = storeOver(storage);
    store.set('gates.max', 40);
    await store.flush();
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => {
      heard.push([...changes]);
      if (heard.length === 1) store.set('gates.limit', 6);
    });
    file.write(text({ $version: 0, max: 5 }));
    storage.listSync('');
    await pause(0);
    await store.flush();
    expect(heard).toEqual([[{ path: 'gates.max', value: 10, origin: 'remote' }], [{ path: 'gates.limit', value: 6, origin: 'local' }]]);
    expect([store.get('gates.max'), file.json()]).toEqual([10, { $version: 2, 'gates.max': 10, 'gates.limit': 6 }]);
  });
});

it('keeps defaults when a newer file replaces an empty first read', async () => {
  const file = fileOf({});
  const store = await openPrefs(GATES, { layers: [{ name: 'machine', storage: file.open() }], migrations: STRICT }) as PrefsStore<PrefGroup>;
  stores.push(store);
  expect(store.get('gates.max')).toBe(10);
  file.write(text({ $version: 3, 'gates.max': 7 }));
  await until(() => !store.writable, 'the fault');
  expect(store.get('gates.max')).toBe(10);
});

it.each([false, true])('applies requested locks to the file it lands on (watch %s)', async (watch) => {
  const file = fileOf({ $version: 2, $locks: ['gates.max'] });
  const store = storeOver(file.open({ watch }));
  file.write(text({ $version: 2, $locks: ['gates.max', 'gates.limit'] }));
  store.unlock(['gates.max', 'gates.limit'], { layer: 'machine' });
  expect(await store.flush()).toBe(true);
  expect(file.json()).not.toHaveProperty('$locks');

  store.lock('gates.max', { layer: 'machine' });
  expect(await store.flush()).toBe(true);
  file.write(text({ $version: 2 }));
  store.lock('gates.max', { layer: 'machine' });
  expect(await store.flush()).toBe(true);
  expect(store.layers()[0]?.locks).toEqual(['gates.max']);

  file.write(text({ $version: 2, $locks: ['gates.max', 'gates.limit'] }));
  store.unlock('gates.limit', { layer: 'machine' });
  expect(await store.flush()).toBe(true);
  expect(store.layers()[0]?.locks).toEqual(['gates.max']);
});

it('leaves the file text alone when the requested locks are already in effect', async () => {
  const saved = { $locks: ['gates.max'] };
  const file = fileOf(saved);
  const store = storeOver(file.open({ watch: false }));
  store.lock('gates.max', { layer: 'machine' });
  store.unlock('gates.limit', { layer: 'machine' });
  expect(await store.flush()).toBe(true);
  expect(file.read()).toBe(text(saved));
  expect(placed).toEqual([]);
});
