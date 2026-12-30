import { createHistory } from '@weasel-js/core';
import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import { CURRENT_DOCUMENT_VERSION, labDocumentKey, quarantineKey } from './document';
import { labStorageKey } from './helpers';
import {
  LAYOUT_RECORD,
  labPrefix,
  recordsOfDocument,
  saveRecord,
  trialRecord,
  UNDOCK_RECORD,
} from './labRecords';
import { type OpenLabStoreOptions, openLabStore } from './openLabStore';
import type { LabDocument, TrialRecord } from './types';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
const P = labPrefix('test');

function trial(id: string, extra: Record<string, unknown> = {}) {
  return { id, instrumentName: 'T', config: {}, state: {}, view: VIEW, ...extra };
}

function open(backing: Map<string, unknown>, overrides: Partial<OpenLabStoreOptions> = {}) {
  return openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing), ...overrides });
}

/** Lab records as a current labkit writes them. */
function storeLab(backing: Map<string, unknown>, doc: Partial<LabDocument>, storageKey = 'test') {
  const full: LabDocument = {
    version: CURRENT_DOCUMENT_VERSION,
    trials: [],
    saves: [],
    layout: {},
    undockedPanels: {},
    mode: 'auto',
    ...doc,
  };
  for (const [name, value] of recordsOfDocument(full)) {
    backing.set(labPrefix(storageKey) + name, structuredClone(value));
  }
}

/** A version-3 document, as the single-document labkit stored one. */
function storeV3(backing: Map<string, unknown>, doc: Record<string, unknown>) {
  backing.set(labDocumentKey('test'), JSON.stringify({ version: 3, ...doc }));
}

/** Let the memory adapter's queued notifications reach the other tab. */
const tick = () => new Promise((r) => setTimeout(r, 0));

const SNAPSHOT = {
  id: 's1',
  name: 'saved',
  trialId: 'w1',
  instrumentName: 'T',
  config: { x: 1 },
  state: { n: 5 },
  savedAt: 1000,
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('openLabStore — a store that cannot be built', () => {
  it('rejects, and stops hearing storage', async () => {
    const memory = createMemoryAdapter(new Map());
    let listening = 0;
    const storage: StorageAdapter = {
      ...memory,
      subscribe: (prefix, on) => {
        listening += 1;
        const stop = memory.subscribe?.(prefix, on);
        return () => {
          listening -= 1;
          stop?.();
        };
      },
    };
    const t: Instrument = { name: 'T', render: () => null } as unknown as Instrument;
    await expect(
      openLabStore({ storageKey: 'test', storage, instruments: [t, { ...t }] }),
    ).rejects.toThrow('two instruments are named "T"');
    expect(listening).toBe(0);
  });
});

describe('openLabStore — round trips', () => {
  it('reopens a trial it stored, with no live undo history until the trial restores one', async () => {
    const backing = new Map<string, unknown>();
    const first = await open(backing);
    first.store.getState().addTrial(trial('w1', { state: { n: 7 } }));
    first.store.getState().setTrialHistory('w1', createHistory(null));
    await first.close();

    const again = await open(backing);
    expect(again.store.getState().trials).toHaveLength(1);
    expect(again.store.getState().trials[0]).toMatchObject({ id: 'w1', state: { n: 7 } });
    expect(again.store.getState().trials[0]?.history).toBeUndefined();
  });

  // An instrument holding a Map, a Set or anything else storage cannot keep
  // needs these at both ends.
  it("runs an instrument's serializers when writing and when reading", async () => {
    const backing = new Map<string, unknown>();
    const serializers = {
      T: {
        serialize: (state: unknown) => [...(state as Map<string, number>)],
        deserialize: (data: unknown) => new Map(data as [string, number][]),
      },
    };
    const first = await open(backing, { serializers });
    first.store.getState().addTrial(trial('w1', { state: new Map([['a', 1]]) }));
    await first.close();
    expect((backing.get(`${P}trial:w1`) as { state: unknown }).state).toEqual([['a', 1]]);

    const again = await open(backing, { serializers });
    expect(again.store.getState().trials[0]?.state).toEqual(new Map([['a', 1]]));
  });

  it('hands `deserialize` the config the state was saved against', async () => {
    const backing = new Map<string, unknown>();
    const first = await open(backing);
    first.store.getState().addTrial(trial('w1', { config: { scale: 4 }, state: { n: 1 } }));
    await first.close();

    const deserialize = vi.fn((data: unknown) => data);
    await open(backing, { serializers: { T: { deserialize } } });
    expect(deserialize).toHaveBeenCalledWith({ n: 1 }, { scale: 4 });
  });

  it('keeps a title and folded sections', async () => {
    const backing = new Map<string, unknown>();
    const first = await open(backing);
    first.store.getState().addTrial(trial('w1'));
    first.store.getState().setTrialTitle('w1', 'Sprocket 7');
    first.store.getState().setTrialSectionCollapsed('w1', 'settings/Shape', true);
    await first.close();

    const t = (await open(backing)).store.getState().trials[0];
    expect(t?.title).toBe('Sprocket 7');
    expect(t?.collapsedSections).toEqual({ 'settings/Shape': true });
  });

  it('keeps saves, layout, undocked panels and mode', async () => {
    const backing = new Map<string, unknown>();
    const first = await open(backing);
    first.store.getState().addTrial(trial('w1'));
    first.store.getState().saveSnapshot('w1', 'first');
    first.store.getState().setLayout({ w1: { h: 9 } });
    first.store.getState().undockPanel('w1', 'settings', 'floating');
    first.store.getState().setMode('light');
    await first.close();

    const s = (await open(backing)).store.getState();
    expect(s.savedSnapshots.map((sn) => sn.name)).toEqual(['first']);
    expect(s.layout).toEqual({ w1: { h: 9 } });
    expect(Object.values(s.undockedPanels)).toEqual([
      { trialId: 'w1', sectionId: 'settings', as: 'floating' },
    ]);
    expect(s.mode).toBe('light');
  });

  it('persists a bare store.setState too', async () => {
    const backing = new Map<string, unknown>();
    const first = await open(backing);
    first.store.setState({ layout: { direct: true } });
    await first.close();
    expect((await open(backing)).store.getState().layout).toEqual({ direct: true });
  });
});

describe('openLabStore — config defaults', () => {
  const stored = (config: unknown) => ({
    trials: [trial('w1', { config })],
    saves: [{ ...SNAPSHOT, config }],
  });

  it('fills a branch a config stored before the schema nested it never had', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, stored({ showGrid: false, gridSize: 40 }));
    const { store } = await open(backing, {
      configDefaults: { T: () => ({ showGrid: true, grid: { size: 20, color: '#fff' } }) },
    });
    expect(store.getState().trials[0]?.config).toEqual({
      showGrid: false,
      gridSize: 40,
      grid: { size: 20, color: '#fff' },
    });
  });

  it('fills the config on a saved snapshot the same way', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, stored({ grid: { size: 40 } }));
    const { store } = await open(backing, {
      configDefaults: { T: () => ({ grid: { size: 20, color: '#fff' } }) },
    });
    expect(store.getState().savedSnapshots[0]?.config).toEqual({
      grid: { size: 40, color: '#fff' },
    });
  });

  it('hands a deserializer the filled config, not the stored one', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, stored({ grid: { size: 40 } }));
    const seen: unknown[] = [];
    await open(backing, {
      configDefaults: { T: () => ({ grid: { size: 20, color: '#fff' } }) },
      serializers: {
        T: {
          deserialize: (state, config) => {
            seen.push(config);
            return state;
          },
        },
      },
    });
    expect(seen).toEqual([{ grid: { size: 40, color: '#fff' } }]);
  });

  it('leaves a config alone when no defaults are registered for its instrument', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, stored({ only: 1 }));
    expect((await open(backing)).store.getState().trials[0]?.config).toEqual({ only: 1 });
  });
});

describe('openLabStore — config migrations', () => {
  const stored = (config: unknown) => ({
    trials: [trial('w1', { config })],
    saves: [{ ...SNAPSHOT, config }],
  });
  const defaults = { T: () => ({ grid: { size: 20, color: '#fff' } }) };
  const moveGridSize = (config: unknown) => {
    const { gridSize, ...rest } = config as Record<string, unknown>;
    if (gridSize === undefined) return config;
    return { ...rest, grid: { ...(rest.grid as object | undefined), size: gridSize } };
  };

  it('moves a renamed value before the defaults fill the gaps', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, stored({ gridSize: 40 }));
    const { store } = await open(backing, {
      configDefaults: defaults,
      configMigrations: { T: moveGridSize },
    });
    expect(store.getState().trials[0]?.config).toEqual({ grid: { size: 40, color: '#fff' } });
  });

  it('moves the config on a saved snapshot the same way', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, stored({ gridSize: 40 }));
    const { store } = await open(backing, {
      configDefaults: defaults,
      configMigrations: { T: moveGridSize },
    });
    expect(store.getState().savedSnapshots[0]?.config).toEqual({
      grid: { size: 40, color: '#fff' },
    });
  });

  it('hands a deserializer the moved config', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, stored({ gridSize: 40 }));
    const seen: unknown[] = [];
    await open(backing, {
      configDefaults: defaults,
      configMigrations: { T: moveGridSize },
      serializers: {
        T: {
          deserialize: (state, config) => {
            seen.push(config);
            return state;
          },
        },
      },
    });
    expect(seen).toEqual([{ grid: { size: 40, color: '#fff' } }]);
  });

  it('moves a trial another writer stores', async () => {
    const backing = new Map<string, unknown>();
    const options = { configDefaults: defaults, configMigrations: { T: moveGridSize } };
    const mine = await open(backing, options);
    const theirs = await open(backing, options);
    theirs.store.getState().addTrial(trial('w2', { config: { gridSize: 7 } }));
    await theirs.close();
    await tick();
    expect(mine.store.getState().trials.find((t) => t.id === 'w2')?.config).toEqual({
      grid: { size: 7, color: '#fff' },
    });
  });
});

describe('openLabStore — instruments set after opening', () => {
  const plain: Instrument = {
    name: 'T',
    initialState: () => ({}),
    render: () => null,
  };
  const mapped: Instrument = {
    ...plain,
    name: 'Mapped',
    serialize: (s) => [...(s as Set<string>)],
    deserialize: (data) => new Set(data as string[]),
  };

  it("writes and reads a trial through an added instrument's serializers", async () => {
    const backing = new Map<string, unknown>();
    const opened = await open(backing, { instruments: [plain] });
    opened.store.getState().setInstruments([plain, mapped]);

    opened.store
      .getState()
      .addTrial(trial('m', { instrumentName: 'Mapped', state: new Set(['a']) }));
    await opened.records.flush();
    expect((backing.get(`${P}trial:m`) as { state: unknown }).state).toEqual(['a']);

    await createMemoryAdapter(backing).set(`${P}trial:r`, {
      ...trial('r', { instrumentName: 'Mapped', state: ['b'] }),
      order: 1,
    });
    await tick();
    expect(opened.store.getState().trials.find((t) => t.id === 'r')?.state).toEqual(new Set(['b']));
    await opened.close();
  });
});

describe('openLabStore — an instrument set after opening whose config migration throws', () => {
  it('keeps the trial and the snapshot it throws on as stored, and migrates the rest', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, {
      trials: [trial('w1', { config: { size: 1 } }), trial('w2', { config: { old: true } })],
      saves: [{ ...SNAPSHOT, config: { old: true } }],
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const opened = await open(backing);
    const late: Instrument = {
      name: 'T',
      initialState: () => ({}),
      render: () => null,
      migrateConfig: (stored) => {
        if ((stored as { old?: boolean }).old) throw new Error('no path from this shape');
        return { ...(stored as object), moved: true };
      },
    };

    opened.store.getState().setInstruments([late]);
    const { trials, savedSnapshots } = opened.store.getState();
    expect(trials.map((t) => t.config)).toEqual([{ size: 1, moved: true }, { old: true }]);
    expect(savedSnapshots[0]?.config).toEqual({ old: true });
    expect(warn).toHaveBeenCalledTimes(2);
    await opened.close();
    expect(backing.get(`${P}trial:w2`)).toMatchObject({ config: { old: true } });
  });
});

describe('openLabStore — what a change writes', () => {
  function counting(backing: Map<string, unknown>) {
    const storage = createMemoryAdapter(backing);
    const set = vi.spyOn(storage, 'set');
    const del = vi.spyOn(storage, 'delete');
    return { storage, set, del };
  }

  it('writes only the trial that changed', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('a'), trial('b')] });
    const { storage, set } = counting(backing);
    const opened = await openLabStore({ storageKey: 'test', storage });
    opened.store.getState().updateTrialState('b', { n: 1 });
    await opened.close();
    expect(set.mock.calls.map(([key]) => key)).toEqual([`${P}trial:b`]);
  });

  it('writes nothing when an instrument is set again as an equal new object', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('a')], saves: [{ ...SNAPSHOT, trialId: 'a' }] });
    const { storage, set } = counting(backing);
    const make = (): Instrument => ({ name: 'T', initialState: () => ({}), render: () => null });
    const opened = await openLabStore({ storageKey: 'test', storage, instruments: [make()] });
    const before = opened.store.getState();
    opened.store.getState().setInstruments([make()]);
    expect(opened.store.getState().trials[0]).toBe(before.trials[0]);
    expect(opened.store.getState().savedSnapshots[0]).toBe(before.savedSnapshots[0]);
    await opened.close();
    expect(set).not.toHaveBeenCalled();
  });

  it('writes nothing for a change to undo history alone', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('a')] });
    const { storage, set } = counting(backing);
    const opened = await openLabStore({ storageKey: 'test', storage });
    opened.store.getState().setTrialHistory('a', createHistory(null));
    await opened.close();
    expect(set).not.toHaveBeenCalled();
  });

  it("deletes a removed trial's record and every value scoped to it", async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('a'), trial('b')] });
    backing.set(`${P}value:trial:a:tab`, 'shape');
    backing.set(`${P}value:trial:b:tab`, 'color');
    const opened = await open(backing);
    opened.store.getState().removeTrial('a');
    await opened.close();
    expect(backing.has(`${P}trial:a`)).toBe(false);
    expect(backing.has(`${P}value:trial:a:tab`)).toBe(false);
    expect(backing.get(`${P}value:trial:b:tab`)).toBe('color');
  });

  it('writes and deletes one record per snapshot', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('w1')], saves: [SNAPSHOT] });
    const opened = await open(backing);
    opened.store.getState().deleteSnapshot('s1');
    await opened.close();
    expect(backing.has(`${P}save:s1`)).toBe(false);
  });

  it('writes a meta record with the first change to a new lab', async () => {
    const backing = new Map<string, unknown>();
    const opened = await open(backing);
    opened.store.getState().setLayout({ a: 1 });
    await opened.close();
    expect(backing.get(`${P}meta`)).toEqual({ version: CURRENT_DOCUMENT_VERSION, mode: 'auto' });
  });

  it('writes nothing for a lab opened and closed untouched', async () => {
    const backing = new Map<string, unknown>();
    await (await open(backing)).close();
    expect(backing.size).toBe(0);
  });
});

describe('openLabStore — trial order', () => {
  it('keeps a reorder across a reload', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('a'), trial('b'), trial('c')] });
    const opened = await open(backing);
    const [a, b, c] = opened.store.getState().trials as [TrialRecord, TrialRecord, TrialRecord];
    opened.store.setState({ trials: [c, a, b] });
    await opened.close();
    const ids = (await open(backing)).store.getState().trials.map((t) => t.id);
    expect(ids).toEqual(['c', 'a', 'b']);
  });

  it('keeps a trial inserted mid-list where it was put', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('a'), trial('c')] });
    const opened = await open(backing);
    const [a, c] = opened.store.getState().trials as [TrialRecord, TrialRecord];
    const b: TrialRecord = trial('b');
    opened.store.setState({ trials: [a, b, c] });
    await opened.close();
    const ids = (await open(backing)).store.getState().trials.map((t) => t.id);
    expect(ids).toEqual(['a', 'b', 'c']);
  });
});

describe('openLabStore — trial records with no order', () => {
  const ids = (lab: { store: { getState(): { trials: TrialRecord[] } } }) =>
    lab.store.getState().trials.map((t) => t.id);

  it.each([
    ['an update to a trial', ['a']],
    ['two trials, in the order of their ids', ['x', 'y']],
    ['two trials, against the order of their ids', ['y', 'x']],
  ])('lists %s where a fresh open does', async (_what, written) => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('a'), trial('b')] });
    const live = await open(backing);
    const other = createMemoryAdapter(backing);
    for (const id of written) await other.set(P + trialRecord(id), trial(id));
    await tick();
    const fresh = await open(backing);
    expect(ids(live)).toEqual(ids(fresh));
    expect(new Set(ids(live))).toEqual(new Set(['a', 'b', ...written]));
    await live.close();
    await fresh.close();
  });

  it('keeps them in place on reload once a trial beside them is stored with one', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, {});
    for (const id of ['a', 'b']) backing.set(P + trialRecord(id), trial(id));
    const live = await open(backing);
    live.store.getState().addTrial(trial('c'));
    await live.close();
    const again = await open(backing);
    expect(ids(again)).toEqual(['a', 'b', 'c']);
    await again.close();
  });
});

describe('openLabStore — two tabs', () => {
  it('keeps a trial each tab added at the same time, in the same order everywhere', async () => {
    const backing = new Map<string, unknown>();
    const tabA = await open(backing);
    const tabB = await open(backing);
    tabB.store.getState().addTrial(trial('b1'));
    tabA.store.getState().addTrial(trial('a1'));
    await Promise.all([tabA.records.flush(), tabB.records.flush()]);
    await tick();

    const order = (s: typeof tabA) => s.store.getState().trials.map((t) => t.id);
    expect(order(tabA)).toEqual(['a1', 'b1']);
    expect(order(tabB)).toEqual(['a1', 'b1']);
    expect(order(await open(backing))).toEqual(['a1', 'b1']);
  });

  it("applies another tab's edit to a trial, taking that tab's undo in place of its own", async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('t1', { state: { n: 0 } }), trial('t2')] });
    const tabA = await open(backing);
    const tabB = await open(backing);
    const kept = createHistory(null);
    tabA.store.getState().setTrialHistory('t1', createHistory(null));
    tabA.store.getState().setTrialHistory('t2', kept);

    tabB.store.getState().updateTrialState('t1', { n: 5 });
    await tabB.records.flush();
    await tick();

    const [t1, t2] = tabA.store.getState().trials;
    expect(t1?.state).toEqual({ n: 5 });
    expect(t1?.history).toBeUndefined();
    expect(t2?.history).toBe(kept);
  });

  it("applies another tab's delete, snapshot, layout and mode without writing them back", async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('t1'), trial('t2')] });
    const storageA = createMemoryAdapter(backing);
    const setA = vi.spyOn(storageA, 'set');
    const tabA = await openLabStore({ storageKey: 'test', storage: storageA });
    const tabB = await open(backing);

    tabB.store.getState().removeTrial('t2');
    tabB.store.getState().saveSnapshot('t1', 'from b');
    tabB.store.getState().setLayout({ t1: { h: 2 } });
    tabB.store.getState().setMode('dark');
    await tabB.records.flush();
    await tick();

    const s = tabA.store.getState();
    expect(s.trials.map((t) => t.id)).toEqual(['t1']);
    expect(s.savedSnapshots.map((sn) => sn.name)).toEqual(['from b']);
    expect(s.layout).toEqual({ t1: { h: 2 } });
    expect(s.mode).toBe('dark');
    await tabA.records.flush();
    expect(setA).not.toHaveBeenCalled();
  });

  it("reads another tab's layout, undocked panels, trial and snapshot with the checks it opens them with", async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('t1')], layout: { t1: { h: 2 } } });
    const tabA = await open(backing);
    const other = createMemoryAdapter(backing);
    await other.set(P + LAYOUT_RECORD, ['not', 'a', 'layout']);
    await other.set(P + UNDOCK_RECORD, 'nope');
    await other.set(P + trialRecord('t2'), [trial('t2')]);
    await other.set(P + saveRecord('s9'), [SNAPSHOT]);
    await tick();

    const s = tabA.store.getState();
    expect(s.layout).toEqual({});
    expect(s.undockedPanels).toEqual({});
    expect(s.trials.map((t) => t.id)).toEqual(['t1']);
    expect(s.savedSnapshots).toEqual([]);
  });

  it('stops writing once another tab stores the lab with a newer labkit', async () => {
    const backing = new Map<string, unknown>();
    const tabA = await open(backing);
    const newer = createMemoryAdapter(backing);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await newer.set(`${P}meta`, { version: CURRENT_DOCUMENT_VERSION + 1, mode: 'auto' });
    await tick();
    tabA.store.getState().setLayout({ mine: true });
    await tabA.close();
    expect(backing.has(`${P}layout`)).toBe(false);
    expect(warn).toHaveBeenCalled();
  });
});

describe('openLabStore — records it cannot use', () => {
  it('opens records from a newer labkit empty, and never writes over them', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('w1')] });
    backing.set(`${P}meta`, { version: 999, mode: 'auto' });
    const before = new Map(backing);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const opened = await open(backing);
    expect(opened.store.getState().trials).toEqual([]);
    opened.store.getState().setMode('light');
    await opened.close();
    expect(backing).toEqual(before);
  });

  describe('one trial that fails to hydrate', () => {
    // An instrument whose stored state for one trial it can no longer read.
    const serializers = {
      T: {
        deserialize: (data: unknown) => {
          if ((data as { bad?: boolean }).bad) throw new Error('unreadable state');
          return data;
        },
      },
    };

    it('opens the rest of the lab, and never writes over or deletes the failed record', async () => {
      const backing = new Map<string, unknown>();
      storeLab(backing, {
        trials: [trial('w1'), trial('w2', { state: { bad: true } }), trial('w3')],
      });
      const stored = structuredClone(backing.get(`${P}trial:w2`));
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const opened = await open(backing, { serializers });
      expect(opened.store.getState().trials.map((t) => t.id)).toEqual(['w1', 'w3']);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain('w2');

      opened.store.getState().updateTrialState('w1', { n: 1 });
      const [w1, w3] = opened.store.getState().trials as [TrialRecord, TrialRecord];
      opened.store.setState({ trials: [w3, w1] });
      opened.store.getState().removeTrial('w3');
      await opened.close();
      expect(backing.get(`${P}trial:w2`)).toEqual(stored);
      expect(backing.has(`${P}trial:w3`)).toBe(false);
    });

    it('opens past a trial whose config fails to migrate, and a snapshot whose does', async () => {
      const backing = new Map<string, unknown>();
      storeLab(backing, {
        trials: [trial('w1'), trial('w2', { config: { old: true } })],
        saves: [SNAPSHOT, { ...SNAPSHOT, id: 's2', config: { old: true } }],
      });
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const migrate = (config: unknown) => {
        if ((config as { old?: boolean }).old) throw new Error('no path from this shape');
        return config;
      };

      const opened = await open(backing, { configMigrations: { T: migrate } });
      expect(opened.store.getState().trials.map((t) => t.id)).toEqual(['w1']);
      expect(opened.store.getState().savedSnapshots.map((s) => s.id)).toEqual(['s1']);
      await opened.close();
      expect(backing.has(`${P}trial:w2`)).toBe(true);
      expect(backing.has(`${P}save:s2`)).toBe(true);
    });

    it('lists what it could not load, and deletes a record only when it is discarded', async () => {
      const backing = new Map<string, unknown>();
      storeLab(backing, {
        trials: [trial('w1'), trial('w2', { state: { bad: true }, title: 'Second' })],
        saves: [SNAPSHOT, { ...SNAPSHOT, id: 's2', config: { old: true } }],
      });
      backing.set(`${P}value:trial:w2:k`, 1);
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const migrate = (config: unknown) => {
        if ((config as { old?: boolean }).old) throw new Error('no path from this shape');
        return config;
      };

      const opened = await open(backing, { serializers, configMigrations: { T: migrate } });
      expect(opened.store.getState().unreadable).toEqual([
        {
          kind: 'trial',
          id: 'w2',
          instrumentName: 'T',
          label: 'Second',
          reason: 'unreadable state',
        },
        {
          kind: 'snapshot',
          id: 's2',
          instrumentName: 'T',
          label: 'saved',
          reason: 'no path from this shape',
        },
      ]);

      opened.store.getState().discardUnreadable('trial', 'w2');
      expect(opened.store.getState().unreadable.map((u) => u.id)).toEqual(['s2']);
      await opened.records.flush();
      expect(backing.has(`${P}trial:w2`)).toBe(false);
      expect(backing.has(`${P}value:trial:w2:k`)).toBe(false);
      expect(backing.has(`${P}save:s2`)).toBe(true);

      opened.store.getState().discardUnreadable('snapshot', 's2');
      await opened.close();
      expect(backing.has(`${P}save:s2`)).toBe(false);
      expect(backing.has(`${P}trial:w1`)).toBe(true);
      expect(backing.has(`${P}save:s1`)).toBe(true);
    });

    it('lists a trial another tab stored unreadably, and unlists it once that tab stores it readably', async () => {
      const backing = new Map<string, unknown>();
      storeLab(backing, { trials: [trial('w1'), trial('w2')] });
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const mine = await open(backing, { serializers });
      const theirs = await open(backing);

      theirs.store.getState().updateTrialState('w2', { bad: true });
      await theirs.records.flush();
      await tick();
      expect(mine.store.getState().unreadable.map((u) => u.id)).toEqual(['w2']);

      theirs.store.getState().updateTrialState('w2', { n: 2 });
      await theirs.records.flush();
      await tick();
      expect(mine.store.getState().unreadable).toEqual([]);
      expect(mine.store.getState().trials.map((t) => t.id)).toEqual(['w1', 'w2']);
      expect(backing.has(`${P}trial:w2`)).toBe(true);
      await mine.close();
      await theirs.close();
    });

    it("drops a trial another tab stored in a state this one cannot read, and leaves that tab's record", async () => {
      const backing = new Map<string, unknown>();
      storeLab(backing, { trials: [trial('w1'), trial('w2')] });
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const mine = await open(backing, { serializers });
      const theirs = await open(backing);

      theirs.store.getState().updateTrialState('w2', { bad: true });
      await theirs.records.flush();
      await tick();

      expect(mine.store.getState().trials.map((t) => t.id)).toEqual(['w1']);
      mine.store.getState().updateTrialState('w1', { n: 1 });
      await mine.close();
      expect(backing.get(`${P}trial:w2`)).toMatchObject({ state: { bad: true } });
    });
  });

  it("drops a snapshot another tab stored with a config this one cannot migrate, and leaves that tab's record", async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('w1')], saves: [SNAPSHOT] });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const migrate = (config: unknown) => {
      if ((config as { old?: boolean }).old) throw new Error('no path from this shape');
      return config;
    };
    const mine = await open(backing, { configMigrations: { T: migrate } });
    const theirs = await open(backing);

    theirs.store.setState({ savedSnapshots: [{ ...SNAPSHOT, config: { old: true } }] });
    await theirs.records.flush();
    await tick();

    expect(mine.store.getState().savedSnapshots).toEqual([]);
    expect(mine.store.getState().unreadable.map((u) => u.id)).toEqual(['s1']);
    mine.store.getState().setInstruments([{ name: 'T', render: () => null } as never]);
    await mine.close();
    await theirs.close();
    expect(backing.get(`${P}save:s1`)).toMatchObject({ config: { old: true } });
  });

  it('ignores a record whose name no lab writes', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('w1')] });
    backing.set(`${P}trial:w1:extra`, { id: 'nope' });
    backing.set(`${P}bogus`, 1);
    expect((await open(backing)).store.getState().trials.map((t) => t.id)).toEqual(['w1']);
  });

  it("never reads another lab's records, even one whose name extends its own", async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('sibling')] }, 'a:trial:x');
    storeLab(backing, { trials: [trial('mine')] }, 'a');
    const opened = await openLabStore({ storageKey: 'a', storage: createMemoryAdapter(backing) });
    expect(opened.store.getState().trials.map((t) => t.id)).toEqual(['mine']);
  });
});

describe('openLabStore — folding a version-3 document', () => {
  it('opens it, writes it as records, and deletes it only after they read back', async () => {
    const backing = new Map<string, unknown>();
    storeV3(backing, {
      trials: [trial('w1', { view: { zoom: 2, pan: { x: 0, y: 0 } } })],
      saves: [SNAPSHOT],
      layout: { w1: { h: 3 } },
      undockedPanels: {},
      mode: 'dark',
    });
    const opened = await open(backing);
    const s = opened.store.getState();
    expect(s.trials.map((t) => t.id)).toEqual(['w1']);
    expect(s.savedSnapshots).toHaveLength(1);
    expect(s.layout).toEqual({ w1: { h: 3 } });
    expect(s.mode).toBe('dark');
    expect(backing.has(labDocumentKey('test'))).toBe(false);
    expect(backing.get(`${P}meta`)).toEqual({ version: CURRENT_DOCUMENT_VERSION, mode: 'dark' });
    expect(backing.has(`${P}trial:w1`)).toBe(true);
  });

  it('opens a version-1 document, whose tiles were still called workspaces', async () => {
    const backing = new Map<string, unknown>();
    backing.set(
      labDocumentKey('test'),
      JSON.stringify({
        version: 1,
        workspaces: [trial('w1', { config: { gain: 3 }, state: { n: 7 } })],
        saves: [{ id: 's1', name: 'a save', trialId: 'w1' }],
        layout: { w1: { h: 3 } },
        mode: 'dark',
      }),
    );
    const s = (await open(backing)).store.getState();
    expect(s.trials[0]).toMatchObject({ id: 'w1', config: { gain: 3 }, state: { n: 7 } });
    expect(s.savedSnapshots).toHaveLength(1);
  });

  it('keeps the old document when the records do not read back', async () => {
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w1')], saves: [], layout: {}, mode: 'auto' });
    const memory = createMemoryAdapter(backing);
    const dropsMeta: StorageAdapter = {
      ...memory,
      set: async (key, value) => {
        if (key === `${P}meta`) return;
        await memory.set(key, value);
      },
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const opened = await openLabStore({ storageKey: 'test', storage: dropsMeta });
    expect(opened.store.getState().trials.map((t) => t.id)).toEqual(['w1']);
    expect(backing.has(labDocumentKey('test'))).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('keeping the old storage'));
  });

  it('writes nothing more once a fold could not confirm its records, so the next open folds again', async () => {
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w1')], saves: [], layout: {}, mode: 'auto' });
    const memory = createMemoryAdapter(backing);
    const dropsMeta: StorageAdapter = {
      ...memory,
      set: async (key, value) => {
        if (key === `${P}meta`) return;
        await memory.set(key, value);
      },
    };
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const opened = await openLabStore({ storageKey: 'test', storage: dropsMeta });
    const written = structuredClone(backing.get(`${P}trial:w1`));
    opened.store.getState().updateTrialState('w1', { n: 7 });
    await opened.close();
    expect(backing.get(`${P}trial:w1`)).toEqual(written);

    const again = await open(backing);
    expect(again.store.getState().trials.map((t) => t.id)).toEqual(['w1']);
    expect(backing.has(labDocumentKey('test'))).toBe(false);
    await again.close();
  });

  it('fills whatever an incomplete document is missing', async () => {
    const backing = new Map<string, unknown>();
    storeV3(backing, {});
    const s = (await open(backing, { initialMode: 'light' })).store.getState();
    expect(s.trials).toEqual([]);
    expect(s.savedSnapshots).toEqual([]);
    expect(s.layout).toEqual({});
    expect(s.mode).toBe('light');
  });

  it('opens a trial stored before titles and folds existed', async () => {
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w1')], saves: [], layout: {}, mode: 'auto' });
    const t = (await open(backing)).store.getState().trials[0];
    expect(t?.title).toBeUndefined();
    expect(t?.collapsedSections).toBeUndefined();
  });

  it('opens a document from a newer labkit empty, and leaves it alone', async () => {
    const backing = new Map<string, unknown>();
    const future = JSON.stringify({ version: 999, trials: [trial('w1')] });
    backing.set(labDocumentKey('test'), future);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const opened = await open(backing);
    expect(opened.store.getState().trials).toEqual([]);
    opened.store.getState().setMode('light');
    await opened.close();
    expect([...backing]).toEqual([[labDocumentKey('test'), future]]);
  });

  it('quarantines an unparseable document, deletes it, and persists again', async () => {
    const backing = new Map<string, unknown>();
    backing.set(labDocumentKey('test'), '{{{not json');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const opened = await open(backing);
    expect(opened.store.getState().trials).toEqual([]);
    opened.store.getState().setMode('light');
    await opened.close();
    expect(backing.get(quarantineKey('test'))).toBe('{{{not json');
    expect(backing.has(labDocumentKey('test'))).toBe(false);
    expect(backing.get(`${P}meta`)).toEqual({ version: CURRENT_DOCUMENT_VERSION, mode: 'light' });
  });

  it('leaves the original alone and stops persisting when the quarantine copy will not land', async () => {
    const backing = new Map<string, unknown>();
    backing.set(labDocumentKey('test'), '{{{not json');
    const memory = createMemoryAdapter(backing);
    const dropsQuarantine: StorageAdapter = {
      ...memory,
      set: async (key, value) => {
        if (key === quarantineKey('test')) return;
        await memory.set(key, value);
      },
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const opened = await openLabStore({ storageKey: 'test', storage: dropsQuarantine });
    opened.store.getState().setMode('light');
    await opened.close();
    expect([...backing]).toEqual([[labDocumentKey('test'), '{{{not json']]);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('could not be quarantined'),
      undefined,
    );
  });
});

describe('openLabStore — folding the four pre-document keys', () => {
  it('folds them, turning the old interstellar theme into dark, and deletes them', async () => {
    const backing = new Map<string, unknown>();
    backing.set(labStorageKey('test', 'workspaces'), JSON.stringify([trial('w1')]));
    backing.set(labStorageKey('test', 'theme'), 'interstellar');
    const s = (await open(backing)).store.getState();
    expect(s.mode).toBe('dark');
    expect(s.trials.map((t) => t.id)).toEqual(['w1']);
    expect(backing.has(labStorageKey('test', 'workspaces'))).toBe(false);
    expect(backing.has(labStorageKey('test', 'theme'))).toBe(false);
  });

  it('keeps the layout, whose old key is also the name of its record', async () => {
    const backing = new Map<string, unknown>();
    const layout = { w1: { w: 2, h: 1 } };
    backing.set(labStorageKey('test', 'workspaces'), JSON.stringify([trial('w1')]));
    backing.set(labStorageKey('test', 'layout'), JSON.stringify(layout));
    const first = await open(backing);
    expect(first.store.getState().layout).toEqual(layout);
    await first.close();
    expect((await open(backing)).store.getState().layout).toEqual(layout);
  });

  it('honors initialMode when the old lab never set a theme', async () => {
    const backing = new Map<string, unknown>();
    backing.set(labStorageKey('test', 'workspaces'), JSON.stringify([]));
    expect((await open(backing, { initialMode: 'dark' })).store.getState().mode).toBe('dark');
  });

  it("folds lab a without touching lab a:saves, whose old document sat where a's saves bucket did", async () => {
    const backing = new Map<string, unknown>();
    const sibling = await openLabStore({
      storageKey: 'a:saves',
      storage: createMemoryAdapter(backing),
    });
    sibling.store.getState().addTrial(trial('sw'));
    await sibling.close();
    backing.set(labStorageKey('a', 'workspaces'), JSON.stringify([]));
    backing.set(labStorageKey('a', 'theme'), 'dark');

    const lab = await openLabStore({ storageKey: 'a', storage: createMemoryAdapter(backing) });
    expect(lab.store.getState().savedSnapshots).toEqual([]);
    expect(lab.store.getState().trials).toEqual([]);
    await lab.close();

    expect(backing.has(labStorageKey('a', 'workspaces'))).toBe(false);
    const again = await openLabStore({
      storageKey: 'a:saves',
      storage: createMemoryAdapter(backing),
    });
    expect(again.store.getState().trials.map((t) => t.id)).toEqual(['sw']);
  });
});

describe('openLabStore — a stored lab read late', () => {
  /** A lab whose storage cannot be listed at open, and can from the next try on. */
  async function openAway(
    backing: Map<string, unknown>,
    overrides: Partial<OpenLabStoreOptions> = {},
  ) {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const memory = createMemoryAdapter(backing);
    const storage: StorageAdapter = {
      ...memory,
      list: vi.fn(memory.list).mockImplementationOnce(async () => {
        throw new Error('storage is away');
      }),
    };
    const opened = await openLabStore({ storageKey: 'test', storage, ...overrides });
    /** The retry lands, and the lab it read is merged in. */
    const arrive = async () => {
      await opened.records.read();
      await tick();
    };
    return { ...opened, arrive };
  }
  const ids = (opened: { store: { getState(): { trials: TrialRecord[] } } }) =>
    opened.store.getState().trials.map((t) => t.id);

  it('opens empty, then takes the stored trials ahead of the ones built while storage was away', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('s1', { state: { n: 1 } }), trial('s2')], mode: 'dark' });
    const opened = await openAway(backing);
    expect(ids(opened)).toEqual([]);
    opened.store.getState().addTrial(trial('new', { state: { n: 9 } }));

    await opened.arrive();
    expect(ids(opened)).toEqual(['s1', 's2', 'new']);
    expect(opened.store.getState().mode).toBe('dark');
    await opened.close();

    expect(backing.get(`${P}trial:new`)).toMatchObject({ state: { n: 9 }, order: 2 });
    expect(backing.get(`${P}trial:s1`)).toMatchObject({ state: { n: 1 }, order: 0 });
    expect(ids(await open(backing))).toEqual(['s1', 's2', 'new']);
  });

  it.each([
    ['changed', ['light'] as const, 'light'],
    ['changed back', ['dark', 'auto'] as const, 'auto'],
  ])('keeps and saves the mode %s during the late read', async (_case, modes, expected) => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { mode: 'dark' });
    const opened = await openAway(backing);
    for (const mode of modes) opened.store.getState().setMode(mode);

    await opened.arrive();
    expect(opened.store.getState().mode).toBe(expected);
    await opened.close();

    const again = await open(backing);
    expect(again.store.getState().mode).toBe(expected);
    await again.close();
  });

  it('migrates the stored lab whole before merging it: configs moved and filled, snapshots too', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('s1', { config: { gridSize: 7 } })], saves: [SNAPSHOT] });
    const opened = await openAway(backing, {
      configMigrations: {
        T: (stored) => {
          const { gridSize, ...rest } = stored as { gridSize?: number };
          return gridSize === undefined ? rest : { ...rest, grid: gridSize };
        },
      },
    });
    await opened.arrive();
    expect(opened.store.getState().trials[0]?.config).toEqual({ grid: 7 });
    expect(opened.store.getState().savedSnapshots.map((s) => s.id)).toEqual(['s1']);
    await opened.close();
  });

  it('folds a version-3 document that arrives late, and deletes it once its records read back', async () => {
    const backing = new Map<string, unknown>();
    storeV3(backing, {
      trials: [trial('old')],
      saves: [],
      layout: {},
      undockedPanels: {},
      mode: 'auto',
    });
    const opened = await openAway(backing);
    opened.store.getState().addTrial(trial('new'));

    await opened.arrive();
    expect(ids(opened)).toEqual(['old', 'new']);
    await opened.close();
    expect(backing.has(labDocumentKey('test'))).toBe(false);
    expect(backing.has(`${P}trial:old`)).toBe(true);
    expect(backing.has(`${P}trial:new`)).toBe(true);
  });

  it('gives a trial id both hold to the stored one, as it would to another writer', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('w1', { state: { from: 'storage' } })] });
    const opened = await openAway(backing);
    opened.store.getState().addTrial(trial('w1', { state: { from: 'away' } }));

    await opened.arrive();
    expect(opened.store.getState().trials.map((t) => t.state)).toEqual([{ from: 'storage' }]);
    await opened.close();
    expect(backing.get(`${P}trial:w1`)).toMatchObject({ state: { from: 'storage' } });
  });

  it('keeps and stores the lab built while away when nothing was stored', async () => {
    const backing = new Map<string, unknown>();
    const opened = await openAway(backing);
    opened.store.getState().addTrial(trial('new'));
    opened.store.getState().setMode('light');
    opened.store.getState().setLayout({ new: { h: 2 } });

    await opened.arrive();
    expect(ids(opened)).toEqual(['new']);
    expect(opened.store.getState().mode).toBe('light');
    await opened.close();
    const again = await open(backing);
    expect(ids(again)).toEqual(['new']);
    expect(again.store.getState().mode).toBe('light');
    expect(again.store.getState().layout).toEqual({ new: { h: 2 } });
  });

  it.each(['light', 'auto'] as const)(
    'keeps and stores a mode set to %s while away, over the stored one',
    async (mode) => {
      const backing = new Map<string, unknown>();
      storeLab(backing, { trials: [trial('s1')], mode: 'dark' });
      const opened = await openAway(backing);
      opened.store.getState().setMode(mode);

      await opened.arrive();
      expect(opened.store.getState().mode).toBe(mode);
      await opened.close();
      expect((await open(backing)).store.getState().mode).toBe(mode);
    },
  );

  it('merges layout by trial, the stored entry winning', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('s1')], layout: { s1: { h: 1 } } });
    const opened = await openAway(backing);
    opened.store.getState().addTrial(trial('new'));
    opened.store.getState().setLayout({ new: { h: 2 }, s1: { h: 9 } });

    await opened.arrive();
    expect(opened.store.getState().layout).toEqual({ new: { h: 2 }, s1: { h: 1 } });
    await opened.close();
    expect(backing.get(`${P}layout`)).toEqual({ new: { h: 2 }, s1: { h: 1 } });
  });

  it('persists what changes after the late lab is in', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('s1')] });
    const opened = await openAway(backing);
    await opened.arrive();
    opened.store.getState().updateTrialState('s1', { n: 3 });
    await opened.close();
    expect(backing.get(`${P}trial:s1`)).toMatchObject({ state: { n: 3 } });
  });

  it('says what was built is lost when closed before the read ever lands', async () => {
    const backing = new Map<string, unknown>();
    storeLab(backing, { trials: [trial('s1')] });
    const before = new Map(backing);
    const opened = await openAway(backing);
    opened.store.getState().addTrial(trial('new'));
    expect(await opened.close()).toBe(false);
    expect(backing).toEqual(before);
  });

  it('closes reporting nothing lost when nothing was built before the read landed', async () => {
    const opened = await openAway(new Map(), { initialMode: 'dark' });
    expect(await opened.close()).toBe(true);
  });

  it('sends a write storage rejected again on its own, without waiting for the next change', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const memory = createMemoryAdapter(backing);
    const storage: StorageAdapter = {
      ...memory,
      set: vi.fn(memory.set).mockImplementationOnce(async () => {
        throw new Error('quota');
      }),
    };
    const opened = await openLabStore({ storageKey: 'test', storage });
    vi.useFakeTimers();
    try {
      opened.store.getState().addTrial(trial('w1'));
      await opened.records.flush();
      expect(backing.has(`${P}trial:w1`)).toBe(false);
      await vi.advanceTimersByTimeAsync(1500);
      expect(backing.has(`${P}trial:w1`)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
    await opened.close();
  });
});
