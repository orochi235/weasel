import { createMemoryAdapter, createRecordCache, type StorageChange } from '@weasel-js/storage';
import { autoRecord, emptyRecord, recordValue, stampRecord } from './stamp';
import { describe, expect, it, vi } from 'vitest';
import { type PrefsMigration, runPrefsMigrations, watchPrefsVersion } from './migrate';
import { VERSION_RECORD } from '@weasel-js/prefs-schema';

const cacheWith = (initial: [string, unknown][]) =>
  createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial });

const renameGrid: PrefsMigration = (records) => {
  if (records.has('view.gridOn')) {
    records.set('view.grid.visible', records.get('view.gridOn'));
    records.delete('view.gridOn');
  }
};
const doubleDensity: PrefsMigration = (records) => {
  const d = records.get('view.density');
  if (typeof d === 'number') records.set('view.density', d * 2);
};

describe('runPrefsMigrations', () => {
  it('carries an auto mark through a migration that renames its leaf', () => {
    const cache = cacheWith([['grid.size', autoRecord(0)], ['grid.other', autoRecord(0)]]);
    runPrefsMigrations(cache, [(_records, auto) => {
      if (auto?.delete('grid.size')) auto.add('grid.step');
    }]);
    expect(cache.has('grid.size')).toBe(false);
    expect(cache.get('grid.step')).toEqual(autoRecord(1));
    expect(cache.get('grid.other')).toEqual(autoRecord(1));
  });

  it('drops an auto mark a migration deletes, and writes a value left at a marked path', () => {
    const cache = cacheWith([['a', autoRecord(0)], ['b', autoRecord(0)]]);
    runPrefsMigrations(cache, [(records, auto) => {
      auto?.delete('a');
      records.set('b', 3);
    }]);
    expect(cache.has('a')).toBe(false);
    expect(recordValue(cache.get('b'))).toBe(3);
  });

  it('runs every migration from the stored version up, in order, and records the new version', () => {
    const cache = cacheWith([['view.gridOn', false], ['view.density', 10]]);
    runPrefsMigrations(cache, [renameGrid, doubleDensity]);
    expect(cache.has('view.gridOn')).toBe(false);
    expect(recordValue(cache.get('view.grid.visible'))).toBe(false);
    expect(recordValue(cache.get('view.density'))).toBe(20);
    expect(cache.get(VERSION_RECORD)).toBe(2);
  });

  it('keeps a current record over an older one a migration renames onto its path', () => {
    const cache = cacheWith([
      [VERSION_RECORD, 1],
      ['view.gridOn', stampRecord(true, 0)],
      ['view.grid.visible', stampRecord(false, 1)],
    ]);
    runPrefsMigrations(cache, [renameGrid]);
    expect(cache.has('view.gridOn')).toBe(false);
    expect(recordValue(cache.get('view.grid.visible'))).toBe(false);
  });

  it.each([autoRecord, emptyRecord])('keeps a current mark when a migration renames a value onto its path', (mark) => {
    const cache = cacheWith([[VERSION_RECORD, 1], ['view.gridOn', stampRecord(true, 0)], ['view.grid.visible', mark(1)]]);
    runPrefsMigrations(cache, [renameGrid]);
    expect(cache.has('view.gridOn')).toBe(false);
    expect(cache.get('view.grid.visible')).toEqual(mark(1));
  });

  it('hands a newer destination value to its own migration', () => {
    const cache = cacheWith([[VERSION_RECORD, 1], ['view.gridOn', stampRecord(true, 0)], ['view.grid.visible', stampRecord(false, 1)]]);
    const next: PrefsMigration = (records) => {
      records.set('view.grid.visible', records.get('view.grid.visible') === false ? 'hidden' : 'shown');
    };
    runPrefsMigrations(cache, [renameGrid, next]);
    expect(cache.has('view.gridOn')).toBe(false);
    expect(cache.get('view.grid.visible')).toEqual(stampRecord('hidden', 2));
  });

  it('reports a write of a value a migration leaves at an auto-marked path, with the version already current', () => {
    const cache = cacheWith([[VERSION_RECORD, 1], ['a', autoRecord(0)]]);
    expect(runPrefsMigrations(cache, [(records) => { records.set('a', 5); }])).toBe(true);
    expect(recordValue(cache.get('a'))).toBe(5);
  });

  it('skips migrations already applied', () => {
    const cache = cacheWith([[VERSION_RECORD, 1], ['view.density', 10]]);
    runPrefsMigrations(cache, [renameGrid, doubleDensity]);
    expect(recordValue(cache.get('view.density'))).toBe(20);
  });

  it('does nothing at the current version', () => {
    const cache = cacheWith([[VERSION_RECORD, 2], ['view.density', 10]]);
    runPrefsMigrations(cache, [renameGrid, doubleDensity]);
    expect(recordValue(cache.get('view.density'))).toBe(10);
  });

  it('records the version on an empty store, so later migrations do not run on fresh data', () => {
    const cache = cacheWith([]);
    runPrefsMigrations(cache, [renameGrid]);
    expect(cache.get(VERSION_RECORD)).toBe(1);
  });

  it('opens read-only on a version newer than it knows', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cache = cacheWith([[VERSION_RECORD, 5], ['view.density', 10]]);
    runPrefsMigrations(cache, [renameGrid]);
    expect(cache.writable).toBe(false);
    expect(recordValue(cache.get('view.density'))).toBe(10);
    expect(warn.mock.calls[0]![0]).toContain('5');
    warn.mockRestore();
  });

  it('writes nothing and opens read-only when a migration throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cache = cacheWith([['view.gridOn', false]]);
    const boom: PrefsMigration = () => {
      throw new Error('boom');
    };
    runPrefsMigrations(cache, [renameGrid, boom]);
    expect(cache.writable).toBe(false);
    expect(recordValue(cache.get('view.gridOn'))).toBe(false);
    expect(cache.has('view.grid.visible')).toBe(false);
    expect(cache.has(VERSION_RECORD)).toBe(false);
    warn.mockRestore();
  });

  it('leaves a read-only cache alone', () => {
    const cache = createRecordCache({
      storage: createMemoryAdapter(),
      prefix: 'p.',
      initial: [['view.density', 10]],
      writable: false,
    });
    runPrefsMigrations(cache, [doubleDensity]);
    expect(recordValue(cache.get('view.density'))).toBe(10);
  });

  it.each([['"1"', '1'], ['1.5', 1.5], ['-1', -1], ['an object', { v: 1 }]])(
    'opens read-only on an unreadable $version (%s), without re-running migrations',
    (_label, bad) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const cache = cacheWith([[VERSION_RECORD, bad], ['view.density', 20]]);
      runPrefsMigrations(cache, [doubleDensity]);
      expect(recordValue(cache.get('view.density'))).toBe(20);
      expect(cache.writable).toBe(false);
      expect(warn.mock.calls[0]![0]).toContain('unreadable $version');
      warn.mockRestore();
    },
  );

  it('deletes a record a migration sets to undefined', () => {
    const cache = cacheWith([['view.old', 1], ['view.density', 10]]);
    runPrefsMigrations(cache, [(records) => records.set('view.old', undefined)]);
    expect(cache.has('view.old')).toBe(false);
    expect(recordValue(cache.get('view.density'))).toBe(10);
  });
});

describe('record stamps', () => {
  it('stamps what an open migrates and what it finds unstamped, with the version reached', () => {
    const cache = cacheWith([[VERSION_RECORD, 1], ['view.density', 10], ['view.name', 'a']]);
    expect(runPrefsMigrations(cache, [renameGrid, doubleDensity])).toBe(true);
    expect(cache.get('view.density')).toEqual({ $at: 2, value: 20 });
    expect(cache.get('view.name')).toEqual({ $at: 2, value: 'a' });
  });

  it('migrates each record from its own stamp, and shows a migration only the records at its version', () => {
    const seen: string[][] = [];
    const spy = (inner: PrefsMigration): PrefsMigration => (records, auto) => { seen.push([...records.keys()]); inner(records, auto); };
    const cache = cacheWith([
      [VERSION_RECORD, 1],
      ['view.gridOn', { $at: 0, value: true }],
      ['view.density', { $at: 1, value: 10 }],
      ['view.zoom', { $at: 2, value: 3 }],
    ]);
    runPrefsMigrations(cache, [spy(renameGrid), spy(doubleDensity)]);
    expect(seen).toEqual([['view.gridOn'], ['view.density', 'view.grid.visible']]);
    expect(cache.get('view.grid.visible')).toEqual({ $at: 2, value: true });
    expect(cache.get('view.density')).toEqual({ $at: 2, value: 20 });
    expect(cache.get('view.zoom')).toEqual({ $at: 2, value: 3 });
  });

  it('writes nothing where every record is stamped current', () => {
    const cache = cacheWith([[VERSION_RECORD, 2], ['view.density', { $at: 2, value: 10 }]]);
    expect(runPrefsMigrations(cache, [renameGrid, doubleDensity])).toBe(false);
  });

  it('reads a value that only looks like a stamp as the value it is', () => {
    const cache = cacheWith([[VERSION_RECORD, 1], ['view.box', { $at: 1, value: 2, extra: true }]]);
    runPrefsMigrations(cache, [renameGrid]);
    expect(cache.get('view.box')).toEqual({ $at: 1, value: { $at: 1, value: 2, extra: true } });
  });
});

describe('watchPrefsVersion', () => {
  it('stops writing when another writer migrates past this build', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>([['p.$version', 1]]);
    const cache = createRecordCache({
      storage: createMemoryAdapter(backing),
      prefix: 'p.',
      initial: [[VERSION_RECORD, 1]],
    });
    watchPrefsVersion(cache, [renameGrid]);
    await createMemoryAdapter(backing).set('p.$version', 2);
    await vi.waitFor(() => expect(cache.writable).toBe(false));
    expect(warn.mock.calls[0]![0]).toContain('migrated to version 2');
    warn.mockRestore();
  });

  const migrated = (backing: Map<string, unknown>) => {
    const cache = createRecordCache({
      storage: createMemoryAdapter(backing),
      prefix: 'p.',
      initial: [
        [VERSION_RECORD, 2],
        ['view.density', 20],
      ],
    });
    watchPrefsVersion(cache, [renameGrid, doubleDensity]);
    return cache;
  };

  it('migrates the records an older writer leaves, from the version it wrote', async () => {
    const backing = new Map<string, unknown>();
    const cache = migrated(backing);
    const older = createMemoryAdapter(backing);
    await older.set('p.view.density', 7);
    await older.set('p.$version', 1);
    await vi.waitFor(() => expect(recordValue(cache.get('view.density'))).toBe(14));
    expect(cache.get(VERSION_RECORD)).toBe(2);
    expect(await cache.flush()).toBe(true);
    expect(recordValue(backing.get('p.view.density'))).toBe(14);
    expect(recordValue(backing.get('p.$version'))).toBe(2);
  });

  it('leaves a record this version wrote alone when a lower version record arrives later', async () => {
    const backing = new Map<string, unknown>();
    const cache = migrated(backing);
    const other = createMemoryAdapter(backing);
    // A peer tab on this build, then an older tab's late version write.
    await other.set('p.view.density', { $at: 2, value: 40 });
    await other.set('p.$version', 1);
    await vi.waitFor(() => expect(cache.get(VERSION_RECORD)).toBe(2));
    await new Promise((r) => setTimeout(r, 10));
    expect(cache.get('view.density')).toEqual({ $at: 2, value: 40 });
  });

  it('migrates a record stamped with an older version as it arrives, whatever the version record says', async () => {
    const backing = new Map<string, unknown>();
    const cache = migrated(backing);
    await createMemoryAdapter(backing).set('p.view.density', { $at: 1, value: 7 });
    await vi.waitFor(() => expect(cache.get('view.density')).toEqual({ $at: 2, value: 14 }));
    expect(cache.get(VERSION_RECORD)).toBe(2);
  });

  it('stops writing when another writer leaves a record stamped past this build', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const cache = migrated(backing);
    await createMemoryAdapter(backing).set('p.view.density', { $at: 3, value: 7 });
    await vi.waitFor(() => expect(cache.writable).toBe(false));
    warn.mockRestore();
  });

  it.each([stampRecord(9, 2), autoRecord(2), emptyRecord(2)])('stops on a newer peer record over a queued local write', async (record) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const backing = new Map<string, unknown>([['p.$version', 1]]);
      const cache = createRecordCache({
        storage: createMemoryAdapter(backing), prefix: 'p.', initial: [[VERSION_RECORD, 1]], debounceMs: 1000,
      });
      watchPrefsVersion(cache, [renameGrid]);
      cache.set('density', stampRecord(4, 1));
      await createMemoryAdapter(backing).set('p.density', record);
      expect(cache.writable).toBe(false);
      await cache.flush();
      expect(backing.get('p.density')).toEqual(record);
    } finally {
      warn.mockRestore();
    }
  });

  it.each([stampRecord(9, 2), autoRecord(2), emptyRecord(2)])('stops on a newer peer record arriving with a version deletion', async (record) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      let send = (_changes: StorageChange[]): void => {};
      const write = vi.fn(async () => {});
      const cache = createRecordCache({
        storage: { ...createMemoryAdapter(), set: write, subscribe: (_, listen) => { send = listen; return () => {}; } },
        prefix: 'p.', initial: [[VERSION_RECORD, 1]],
      });
      watchPrefsVersion(cache, [renameGrid]);
      send([['p.$version', undefined], ['p.density', record]]);
      expect(cache.writable).toBe(false);
      await cache.flush();
      expect(write).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('writes its version back, and migrates nothing, when another writer clears the store', async () => {
    const backing = new Map<string, unknown>();
    const cache = migrated(backing);
    const other = createMemoryAdapter(backing);
    await other.delete('p.$version');
    await other.set('p.view.gridOn', true);
    await new Promise((r) => setTimeout(r, 10));
    expect(recordValue(cache.get('view.density'))).toBe(20);
    expect(recordValue(cache.get('view.gridOn'))).toBe(true);
    expect(await cache.flush()).toBe(true);
    expect(recordValue(backing.get('p.$version'))).toBe(2);
  });

  it('stops listening once unsubscribed', async () => {
    const backing = new Map<string, unknown>();
    const cache = createRecordCache({ storage: createMemoryAdapter(backing), prefix: 'p.' });
    watchPrefsVersion(cache, [renameGrid])();
    await createMemoryAdapter(backing).set('p.$version', 2);
    await new Promise((r) => setTimeout(r, 10));
    expect(cache.writable).toBe(true);
  });

  it('reads a store of a million records without overflowing the call stack', () => {
    const records = Array.from({ length: 1_000_000 }, (_, i): [string, unknown] => [`r.${i}`, i]);
    const cache = cacheWith([[VERSION_RECORD, 2], ...records]);
    runPrefsMigrations(cache, [renameGrid, doubleDensity]);
    expect(cache.get(VERSION_RECORD)).toBe(2);
  }, 30_000);
});
