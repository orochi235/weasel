import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOCKS_RECORD, VERSION_RECORD } from '@weasel-js/prefs-schema';
import { type PrefsMigration, runPrefsMigrations } from './migrate';
import { openPrefsSync } from './open';
import { lateStorage, settle, testStorage } from './openLayers.fixture';
import { autoRecord, stampRecord } from './stamp';
import type { PrefChange } from './store';
import { group, number } from './store.notices.fixture';

afterEach(() => vi.restoreAllMocks());

/** Renames `old` to `n`, in the records and the locks. */
const rename: PrefsMigration = (records, _auto, _empty, locks) => {
  if (records.has('old')) records.set('n', records.get('old'));
  records.delete('old');
  if (locks?.delete('old')) locks.add('n');
};

describe('the locks a migration is handed', () => {
  /** What is left of `records` by `migrations`, and what each of them saw. */
  const run = (records: Record<string, unknown>, ...migrations: PrefsMigration[]) => {
    const saw: unknown[] = [];
    const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial: Object.entries(records) });
    runPrefsMigrations(cache, migrations.map((migrate): PrefsMigration => (given, auto, empty, locks) => {
      saw.push({ records: [...given.keys()], marks: [...auto!, ...empty!], locks: [...locks!] });
      migrate(given, auto, empty, locks);
    }));
    return { saw, locks: cache.get(LOCKS_RECORD), cache };
  };

  it('a migration that renames a leaf renames its lock', () => {
    const { locks, saw } = run({ old: 1, [LOCKS_RECORD]: ['old', 'm'] }, rename);
    expect(locks).toEqual(stampRecord(['m', 'n'], 1));
    expect(saw).toEqual([{ records: ['old'], marks: [], locks: ['old', 'm'] }]);
  });

  it('are never among the records or the marks, whatever is stored for them', () => {
    for (const held of [['old'], stampRecord(['old'], 0), autoRecord(0), 'old']) {
      const { saw } = run({ [LOCKS_RECORD]: held }, rename);
      expect(saw).toEqual([{ records: [], marks: [], locks: Array.isArray(held) || (held as { value?: unknown }).value ? ['old'] : [] }]);
    }
  });

  it('move by their record\'s own stamp', () => {
    const { locks, saw } = run({ [VERSION_RECORD]: 0, m: stampRecord(1, 0), [LOCKS_RECORD]: stampRecord(['m'], 1) }, () => {}, (_, __, ___, held) => held!.add('k'));
    expect(saw).toEqual([{ records: ['m'], marks: [], locks: [] }, { records: ['m'], marks: [], locks: ['m'] }]);
    expect(locks).toEqual(stampRecord(['m', 'k'], 2));
  });

  it('go where a migration leaves none, and come where one adds the first', () => {
    expect(run({ [LOCKS_RECORD]: ['m'] }, (_, __, ___, held) => held!.clear()).cache.has(LOCKS_RECORD)).toBe(false);
    expect(run({ m: 1 }, (_, __, ___, held) => held!.add('m'), () => {}).locks).toEqual(stampRecord(['m'], 2));
  });

  it('are left as stored where no migration is due, a list or not', () => {
    const current = { [VERSION_RECORD]: 1, m: stampRecord(1, 0) };
    for (const held of [stampRecord(['m'], 1), 'nonsense', stampRecord('nonsense', 1)]) {
      expect(run({ ...current, [LOCKS_RECORD]: held }, (_, __, ___, locks) => locks!.add('k')).locks).toEqual(held);
    }
    // An open stamps what it finds unstamped, as it does any record.
    expect(run({ ...current, [LOCKS_RECORD]: ['m'] }, () => {}).locks).toEqual(stampRecord(['m'], 1));
  });

  it('newer than this build stop the store saving, as any record does', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(run({ [LOCKS_RECORD]: stampRecord(['m'], 7) }, rename).cache.writable).toBe(false);
  });
});

const SCHEMA = group({ n: number(), m: number(), k: number() });

it('locks of values, read-only storage, and storage are renamed alike', () => {
  const locks = ['old'];
  for (const source of [
    { values: { old: 1 }, locks, version: 0 },
    { storage: testStorage({ old: 1, [LOCKS_RECORD]: locks }).storage, readOnly: true },
    { storage: testStorage({ old: 1, [LOCKS_RECORD]: locks }).storage },
  ]) {
    const user = { name: 'user', storage: testStorage({ n: 5 }).storage };
    const store = openPrefsSync(SCHEMA, { layers: [user, { name: 'project', canLock: true, ...source }], writes: 'user', migrations: [rename] });
    expect([store.get('n'), store.blocked('n'), store.layers()[1]!.locks]).toEqual([1, { why: 'locked', by: 'project' }, ['n']]);
  }
});

describe('locks made in a layer not read yet', () => {
  const opened = (records: Record<string, unknown>, migrations: PrefsMigration[] = []) => {
    const project = testStorage(records);
    const { storage, land } = lateStorage(project.storage);
    const store = openPrefsSync(SCHEMA, {
      layers: [{ name: 'user', storage: testStorage({ n: 5, m: 5, k: 5 }).storage }, { name: 'project', storage, canLock: true }], writes: 'user', migrations,
    });
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => heard.push(changes));
    const landed = async () => {
      land();
      await store.whenRead();
      expect(await store.flush()).toBe(true);
      return { locks: store.layers()[1]!.locks, stored: project.backing.get(LOCKS_RECORD) };
    };
    return { store, landed, heard };
  };

  it('are added to those stored there', async () => {
    const { store, landed } = opened({ [LOCKS_RECORD]: ['m'], m: 2 });
    store.lock('n', { layer: 'project' });
    expect(await landed()).toEqual({ locks: ['m', 'n'], stored: stampRecord(['m', 'n'], 0) });
    expect([store.get('m'), store.get('n')]).toEqual([2, 0]);
  });

  it('and taken back there, are taken from those stored, the last call for a path standing', async () => {
    const { store, landed } = opened({ [LOCKS_RECORD]: ['n', 'm', 'k'] });
    store.unlock('n', { layer: 'project' });
    store.unlock('k', { layer: 'project' });
    store.lock(['k', 'n'], { layer: 'project' });
    store.unlock('n', { layer: 'project' });
    expect([...(await landed()).locks].sort()).toEqual(['k', 'm']);
  });

  it('are added to those stored there where a subscriber locks more on hearing of the read', async () => {
    const { store, landed } = opened({ [LOCKS_RECORD]: ['m'], m: 2 });
    store.lock('k', { layer: 'project' });
    const stop = store.subscribe(() => {
      stop();
      store.lock('n', { layer: 'project' });
    });
    expect([...(await landed()).locks].sort()).toEqual(['k', 'm', 'n']);
  });

  it('leave no record where nothing is locked', async () => {
    const { store, landed } = opened({ m: 2 });
    store.unlock('n', { layer: 'project' });
    expect(await landed()).toEqual({ locks: [], stored: undefined });
  });

  it('are added to those stored at an older version, migrated', async () => {
    const { store, landed } = opened({ [LOCKS_RECORD]: ['old'], old: 2 }, [rename]);
    store.lock('m', { layer: 'project' });
    expect(await landed()).toEqual({ locks: ['n', 'm'], stored: stampRecord(['n', 'm'], 1) });
    expect(store.get('n')).toBe(2);
  });

  it('tell of each leaf once as they land', async () => {
    const { store, landed, heard } = opened({ [LOCKS_RECORD]: ['m'], m: 2 });
    store.lock('n', { layer: 'project' });
    heard.length = 0;
    await landed();
    await settle();
    expect(heard.flat().map(({ path, value }) => [path, value])).toEqual([['m', 2]]);
  });
});

it('migrates stored locks with their values and marks before applying a late edit', async () => {
  const project = testStorage({ old: 2, mark: autoRecord(0), [LOCKS_RECORD]: ['old'] });
  const { storage, land } = lateStorage(project.storage);
  const store = openPrefsSync(SCHEMA, {
    layers: [{ name: 'user', storage: testStorage().storage }, { name: 'project', storage, canLock: true }], writes: 'user',
    migrations: [(records, auto, _empty, locks) => {
      if (records.get('old') === 2 && auto?.has('mark') && locks?.delete('old')) locks.add('n');
    }],
  });
  store.lock('m', { layer: 'project' });
  land();
  await store.whenRead();
  expect(await store.flush()).toBe(true);
  expect(store.layers()[1]!.locks).toEqual(['n', 'm']);
});

it('preserves stored locks when migration fails during a late edit', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const original = stampRecord(['old'], 0);
  const project = testStorage({ [LOCKS_RECORD]: original });
  const { storage, land } = lateStorage(project.storage);
  const store = openPrefsSync(SCHEMA, {
    layers: [{ name: 'user', storage: testStorage().storage }, { name: 'project', storage, canLock: true }], writes: 'user',
    migrations: [(_records, _auto, _empty, locks) => {
      if (locks?.has('old')) throw new Error('cannot migrate old locks');
    }],
  });
  store.lock('m', { layer: 'project' });
  land();
  await store.whenRead();
  await store.flush();
  expect(project.backing.get(LOCKS_RECORD)).toEqual(original);
  expect(project.backing.has(VERSION_RECORD)).toBe(false);
});
