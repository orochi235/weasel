import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import { AUTO } from '../config/auto';
import type { Instrument } from '../instrument/types';
import type { TrialTool } from '../tools/types';
import { emptyDocument } from './document';
import { remoteState } from './labRecordReads';
import { trialRecord } from './labRecords';
import { createLabStore } from './store';
import type { CreateLabStoreOptions, LabDocument } from './types';

function makeStore(overrides?: CreateLabStoreOptions) {
  return createLabStore({ ...overrides });
}

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };

describe('createLabStore — initial state', () => {
  it('starts with empty trials and saves', () => {
    const s = makeStore();
    expect(s.getState().trials).toEqual([]);
    expect(s.getState().savedSnapshots).toEqual([]);
  });

  it('uses initialMode when provided', () => {
    const s = makeStore({ initialMode: 'light' });
    expect(s.getState().mode).toBe('light');
  });

  it('defaults mode to auto', () => {
    const s = makeStore();
    expect(s.getState().mode).toBe('auto');
  });
});

describe('addTrial', () => {
  it('adds a trial with no undo history', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'Test',
      config: {},
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    expect(s.getState().trials).toHaveLength(1);
    expect(s.getState().trials[0]?.history).toBeUndefined();
  });
});

describe('removeTrial', () => {
  it('removes by id', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: {},
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().removeTrial('w1');
    expect(s.getState().trials).toHaveLength(0);
  });
});

describe('updateTrialState', () => {
  it('updates state with a plain value', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: {},
      state: { n: 0 },
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().updateTrialState('w1', { n: 42 });
    expect(s.getState().trials[0]?.state).toEqual({ n: 42 });
  });

  it('updates state with an updater function', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: {},
      state: { n: 1 },
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().updateTrialState('w1', (prev: unknown) => ({
      n: (prev as { n: number }).n + 1,
    }));
    expect((s.getState().trials[0]?.state as { n: number } | undefined)?.n).toBe(2);
  });
});

describe('updateTrialConfig', () => {
  it('updates a single config key', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: { x: 1, y: 2 },
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().updateTrialConfig('w1', 'x', 99);
    expect((s.getState().trials[0]?.config as { x: number } | undefined)?.x).toBe(99);
    expect((s.getState().trials[0]?.config as { y: number } | undefined)?.y).toBe(2);
  });

  it('writes down a dotted path without disturbing its siblings', () => {
    const s = makeStore();
    const config = { grid: { size: 20, color: '#fff' }, showGrid: true };
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config,
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().updateTrialConfig('w1', 'grid.size', 40);
    expect(s.getState().trials[0]?.config).toEqual({
      grid: { size: 40, color: '#fff' },
      showGrid: true,
    });
    // The record handed in is never mutated: a trial re-renders on identity.
    expect(config.grid.size).toBe(20);
  });
});

describe('setMode', () => {
  it('updates mode', () => {
    const s = makeStore();
    s.getState().setMode('dark');
    expect(s.getState().mode).toBe('dark');
  });
});

describe('save/load/delete snapshots', () => {
  it('saveSnapshot creates a snapshot', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: { x: 1 },
      state: { n: 5 },
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().saveSnapshot('w1', 'my save');
    const snaps = s.getState().savedSnapshots;
    expect(snaps).toHaveLength(1);
    expect(snaps[0]?.name).toBe('my save');
    expect(snaps[0]?.instrumentName).toBe('T');
  });

  it('loadSnapshot restores state and config', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: { x: 1 },
      state: { n: 5 },
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().saveSnapshot('w1', 'snap1');
    s.getState().updateTrialState('w1', { n: 99 });
    s.getState().updateTrialConfig('w1', 'x', 9);
    const snapId = s.getState().savedSnapshots[0]?.id ?? '';
    s.getState().loadSnapshot(snapId, 'w1');
    expect(s.getState().trials[0]?.state).toEqual({ n: 5 });
    expect(s.getState().trials[0]?.config).toEqual({ x: 1 });
  });

  it('loadSnapshot keeps the marks but not their undo history', () => {
    const s = makeStore();
    s.getState().addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    s.getState().saveSnapshot('w1', 'snap1');
    s.getState().updateTrialAnnotations('w1', { version: 1, scenes: { a: {} }, history: {} });
    s.getState().loadSnapshot(s.getState().savedSnapshots[0]?.id ?? '', 'w1');
    expect(s.getState().trials[0]?.annotations).toEqual({ version: 1, scenes: { a: {} } });
  });

  it('loadSnapshot restores the auto paths the trial had when saved', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: { x: 1, y: 2 },
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
      auto: ['x'],
    });
    s.getState().saveSnapshot('w1', 'snap1');
    expect(s.getState().savedSnapshots[0]?.auto).toEqual(['x']);
    const snapId = s.getState().savedSnapshots[0]?.id ?? '';

    const w = s.getState().trials[0];
    s.getState().addTrial({ ...(w as NonNullable<typeof w>), id: 'w2', auto: ['y'] });
    s.getState().loadSnapshot(snapId, 'w2');
    expect(s.getState().trials[1]?.auto).toEqual(['x']);
  });

  it('a snapshot saved with nothing auto pins every field on load', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: { x: 1 },
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().saveSnapshot('w1', 'snap1');
    expect(s.getState().savedSnapshots[0]?.auto).toEqual([]);
    const snapId = s.getState().savedSnapshots[0]?.id ?? '';
    s.getState().updateTrialConfig('w1', 'x', AUTO);
    expect(s.getState().trials[0]?.auto).toEqual(['x']);
    s.getState().loadSnapshot(snapId, 'w1');
    expect(s.getState().trials[0]?.auto).toBeUndefined();
  });

  it("a snapshot saved before snapshots carried auto paths leaves the trial's own", () => {
    const snap = {
      id: 'old',
      name: 'old',
      trialId: 'w1',
      instrumentName: 'T',
      config: { x: 7 },
      state: {},
      savedAt: 1,
    };
    const s = makeStore({
      initial: { ...emptyDocument('auto'), saves: [snap] },
    });
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: { x: 1 },
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
      auto: ['x'],
    });
    s.getState().loadSnapshot('old', 'w1');
    expect(s.getState().trials[0]?.config).toEqual({ x: 7 });
    expect(s.getState().trials[0]?.auto).toEqual(['x']);
  });

  it('loadSnapshot blocks cross-instrument load', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'A',
      config: {},
      state: { n: 1 },
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().addTrial({
      id: 'w2',
      instrumentName: 'B',
      config: {},
      state: { n: 2 },
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().saveSnapshot('w1', 'snap-a');
    const snapId = s.getState().savedSnapshots[0]?.id ?? '';
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const before = s.getState().trials[1];
    s.getState().loadSnapshot(snapId, 'w2');
    expect(warn).toHaveBeenCalled();
    expect(s.getState().trials[1]).toBe(before);
    warn.mockRestore();
  });

  it('deleteSnapshot removes the snapshot', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: {},
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    s.getState().saveSnapshot('w1', 'snap');
    const id = s.getState().savedSnapshots[0]?.id ?? '';
    s.getState().deleteSnapshot(id);
    expect(s.getState().savedSnapshots).toHaveLength(0);
  });

  it('filters snapshots for an explicitly empty trial id', () => {
    const s = makeStore();
    for (const id of ['', 'other']) {
      s.getState().addTrial({ id, instrumentName: 'T', config: {}, state: {}, view: VIEW });
      s.getState().saveSnapshot(id, id);
    }
    expect(
      s
        .getState()
        .listSnapshots('')
        .map((snapshot) => snapshot.trialId),
    ).toEqual(['']);
  });

  it('breaks equal snapshot timestamps by id', () => {
    const s = makeStore();
    const snapshot = {
      trialId: 't',
      instrumentName: 'T',
      name: 'save',
      config: {},
      state: {},
      savedAt: 1,
    };
    s.setState({
      savedSnapshots: [
        { ...snapshot, id: 'z' },
        { ...snapshot, id: 'a' },
      ],
    });
    expect(
      s
        .getState()
        .listSnapshots()
        .map(({ id }) => id),
    ).toEqual(['a', 'z']);
  });

  it('listSnapshots returns newest first', () => {
    const s = makeStore();
    s.getState().addTrial({
      id: 'w1',
      instrumentName: 'T',
      config: {},
      state: {},
      view: { zoom: 1, pan: { x: 0, y: 0 } },
    });
    const now = vi.spyOn(Date, 'now').mockReturnValueOnce(1).mockReturnValueOnce(2);
    try {
      s.getState().saveSnapshot('w1', 'first');
      s.getState().saveSnapshot('w1', 'second');
    } finally {
      now.mockRestore();
    }
    const list = s.getState().listSnapshots('w1');
    expect(list[0]?.name).toBe('second');
  });
});

describe('undocking a sidebar panel', () => {
  it('starts with nothing undocked', () => {
    expect(makeStore().getState().undockedPanels).toEqual({});
  });

  it('records an undock and docks it back', () => {
    const s = makeStore();
    s.getState().addTrial({ id: 't1', instrumentName: 'i', config: {}, state: {}, view: null });
    s.getState().undockPanel('t1', 'settings', 'floating');
    expect(Object.values(s.getState().undockedPanels)).toEqual([
      { trialId: 't1', sectionId: 'settings', as: 'floating' },
    ]);
    s.getState().dockPanel('t1', 'settings');
    expect(s.getState().undockedPanels).toEqual({});
  });

  it('undocks nothing for a trial that is not open', () => {
    const s = makeStore();
    const heard = vi.fn();
    s.subscribe(heard);
    s.getState().undockPanel('gone', 'settings');
    expect(s.getState().undockedPanels).toEqual({});
    expect(heard).not.toHaveBeenCalled();
  });

  it('closing a trial takes its undocked panels with it', () => {
    const s = makeStore();
    s.getState().addTrial({ id: 't1', instrumentName: 'i', config: {}, state: {}, view: null });
    s.getState().undockPanel('t1', 'settings');
    s.getState().removeTrial('t1');
    expect(s.getState().undockedPanels).toEqual({});
  });
});

describe('setTrialTitle', () => {
  it('holds a title and returns to the instrument name on null', () => {
    const s = makeStore();
    s.getState().addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    s.getState().setTrialTitle('w1', 'Sprocket 7');
    expect(s.getState().trials[0]?.title).toBe('Sprocket 7');
    s.getState().setTrialTitle('w1', null);
    expect(s.getState().trials[0]?.title).toBeUndefined();
  });

  it('leaves the record alone when the title is unchanged', () => {
    const s = makeStore();
    s.getState().addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    s.getState().setTrialTitle('w1', 'Sprocket 7');
    const before = s.getState().trials[0];
    s.getState().setTrialTitle('w1', 'Sprocket 7');
    expect(s.getState().trials[0]).toBe(before);
  });
});

describe('setTrialSectionCollapsed', () => {
  it('folds one section without touching the others', () => {
    const s = makeStore();
    s.getState().addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    s.getState().setTrialSectionCollapsed('w1', 'settings', true);
    s.getState().setTrialSectionCollapsed('w1', 'marks', false);
    expect(s.getState().trials[0]?.collapsedSections).toEqual({ settings: true, marks: false });
  });

  it('leaves the record alone when the fold is unchanged', () => {
    const s = makeStore();
    s.getState().addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    s.getState().setTrialSectionCollapsed('w1', 'settings', true);
    const before = s.getState().trials[0];
    s.getState().setTrialSectionCollapsed('w1', 'settings', true);
    expect(s.getState().trials[0]).toBe(before);
  });
});

describe('createLabStore — a document with null entries', () => {
  it('opens the readable trials and snapshots beside them', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const w1 = { id: 'w1', instrumentName: 'T', config: {}, state: {}, view: null };
    const s1 = {
      id: 's1',
      name: 'n',
      trialId: 'w1',
      instrumentName: 'T',
      config: {},
      state: {},
      savedAt: 1,
    };
    const store = createLabStore({
      initial: {
        ...emptyDocument('auto'),
        trials: [null, w1] as unknown as LabDocument['trials'],
        saves: [null, s1] as unknown as LabDocument['saves'],
      },
    });
    expect(store.getState().trials.map((t) => t.id)).toEqual(['w1']);
    expect(store.getState().savedSnapshots.map((s) => s.id)).toEqual(['s1']);
    warn.mockRestore();
  });
});

describe('setInstruments', () => {
  const small: Instrument = {
    name: 'Grid',
    defaultConfig: () => ({ size: 10 }),
    initialState: () => ({}),
    render: () => null,
  };
  const other: Instrument = { ...small, name: 'Other', defaultConfig: () => ({ n: 1 }) };

  function trial(id: string, instrumentName: string, config: unknown) {
    return { id, instrumentName, config, state: {}, view: null };
  }

  it('fills a replaced instrument’s open trials from its new defaults', () => {
    const store = createLabStore({ instruments: [small, other] });
    store.getState().addTrial(trial('a', 'Grid', { size: 4 }));
    store.getState().addTrial(trial('b', 'Other', { n: 2 }));
    const untouched = store.getState().trials[1];

    const grown: Instrument = { ...small, defaultConfig: () => ({ size: 10, color: 'red' }) };
    store.getState().setInstruments([grown, other]);

    expect(store.getState().trials[0]?.config).toEqual({ size: 4, color: 'red' });
    expect(store.getState().trials[1]).toBe(untouched);
    expect(store.getState().instruments).toEqual([grown, other]);
  });

  it('drops a trial tool the replaced instrument no longer declares', () => {
    const tool = (id: string): TrialTool => ({ id, label: id, icon: id as TrialTool['icon'] });
    const tooled = { ...small, tools: { tools: [tool('pen'), tool('box')] } } as Instrument;
    const store = createLabStore({ instruments: [tooled] });
    store.getState().addTrial(trial('a', 'Grid', { size: 4 }));
    store.getState().setTrialTool('a', 'box');
    store
      .getState()
      .setInstruments([{ ...tooled, tools: { tools: [tool('pen')], initial: 'pen' } }]);
    expect(store.getState().trials[0]?.activeToolId).toBeUndefined();
  });

  it('opens a stored trial without a tool its instrument no longer declares, and keeps one it does', () => {
    const tool = (id: string): TrialTool => ({ id, label: id, icon: id as TrialTool['icon'] });
    const tooled = { ...small, tools: { tools: [tool('pen')], initial: 'pen' } } as Instrument;
    const stored = (id: string, activeToolId: string) => ({
      ...trial(id, 'Grid', { size: 4 }),
      activeToolId,
    });
    const store = createLabStore({
      instruments: [tooled],
      initial: { ...emptyDocument('auto'), trials: [stored('a', 'box'), stored('b', 'pen')] },
    });
    expect(store.getState().trials[0]?.activeToolId).toBeUndefined();
    expect(store.getState().trials[1]?.activeToolId).toBe('pen');
  });

  it('reads a trial another tab wrote without a tool its instrument no longer declares', () => {
    const tool = (id: string): TrialTool => ({ id, label: id, icon: id as TrialTool['icon'] });
    const tooled = { ...small, tools: { tools: [tool('pen')], initial: 'pen' } } as Instrument;
    const store = createLabStore({ instruments: [tooled] });
    const records = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p:' });
    const next = remoteState(
      store.getState(),
      store.getState().instrumentHooks,
      records,
      [
        {
          name: trialRecord('a'),
          value: { ...trial('a', 'Grid', { size: 4 }), activeToolId: 'box' },
          origin: 'remote',
        },
      ],
      new Map(),
    );
    expect(next.trials?.[0]?.id).toBe('a');
    expect(next.trials?.[0]?.activeToolId).toBeUndefined();
  });

  it('drops a declared tool when the replaced instrument declares no list or an empty one', () => {
    const tool = (id: string): TrialTool => ({ id, label: id, icon: id as TrialTool['icon'] });
    const tooled = { ...small, tools: { tools: [tool('box')] } } as Instrument;
    for (const next of [{ ...small }, { ...small, tools: { tools: [] } } as Instrument]) {
      const store = createLabStore({ instruments: [tooled] });
      store.getState().addTrial(trial('a', 'Grid', { size: 4 }));
      store.getState().setTrialTool('a', 'box');
      store.getState().setInstruments([next]);
      expect(store.getState().trials[0]?.activeToolId).toBeUndefined();
    }
  });

  it('keeps a tool id no definition declared', () => {
    const store = createLabStore({ instruments: [small] });
    store.getState().addTrial(trial('a', 'Grid', { size: 4 }));
    store.getState().setTrialTool('a', 'own');
    store.getState().setInstruments([{ ...small }]);
    expect(store.getState().trials[0]?.activeToolId).toBe('own');
  });

  it('serializes an instrument added after the store was built', () => {
    const store = createLabStore({ instruments: [small] });
    const mapped: Instrument = {
      ...small,
      name: 'Mapped',
      serialize: (s) => ({ seen: [...(s as { seen: Set<string> }).seen] }),
    };
    store.getState().setInstruments([small, mapped]);
    store.getState().addTrial({
      id: 'm',
      instrumentName: 'Mapped',
      config: { size: 10 },
      state: { seen: new Set(['a']) },
      view: null,
    });
    store.getState().saveSnapshot('m', 'one');
    expect(store.getState().savedSnapshots[0]?.state).toEqual({ seen: ['a'] });
  });

  it('throws on two instruments with one name, at creation and on replacement', () => {
    const twin: Instrument = { ...other, name: 'Grid' };
    expect(() => createLabStore({ instruments: [small, twin] })).toThrow(
      /two instruments are named "Grid"/,
    );
    const store = createLabStore({ instruments: [small] });
    expect(() => store.getState().setInstruments([small, twin])).toThrow(/"Grid"/);
    expect(store.getState().instruments).toEqual([small]);
  });

  it('decodes the stored state of a trial whose instrument arrives after it loaded', () => {
    const setty: Instrument = {
      ...small,
      name: 'Setty',
      serialize: (st) => ({ seen: [...(st as { seen: Set<string> }).seen] }),
      deserialize: (data) => ({ seen: new Set((data as { seen: string[] }).seen) }),
    };
    const store = createLabStore({
      instruments: [small],
      initial: {
        ...emptyDocument('auto'),
        trials: [
          { id: 's', instrumentName: 'Setty', config: {}, state: { seen: ['a'] }, view: null },
        ],
      },
    });
    store.getState().setInstruments([small, setty]);
    const state = store.getState().trials[0]?.state as { seen?: unknown } | undefined;
    const seen = state?.seen;
    expect(Object.prototype.toString.call(seen)).toBe('[object Set]');
    store.getState().saveSnapshot('s', 'one');
    expect(store.getState().savedSnapshots[0]?.state).toEqual({ seen: ['a'] });
  });

  it('keeps a trial as it was when the new instrument cannot decode its state', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createLabStore({ instruments: [small] });
    store.getState().addTrial(trial('a', 'Grid', { size: 4 }));
    const before = store.getState().trials[0];
    const picky: Instrument = {
      ...small,
      deserialize: () => {
        throw new Error('unreadable');
      },
    };
    store.getState().setInstruments([picky]);
    expect(store.getState().trials[0]).toBe(before);
    warn.mockRestore();
  });

  it('keeps a trial as it was when its config will not migrate, though its state would decode', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createLabStore({ instruments: [small] });
    store.getState().addTrial(trial('a', 'Grid', { size: 4 }));
    const before = store.getState().trials[0];
    const picky: Instrument = {
      ...small,
      migrateConfig: () => {
        throw new Error('no path from this shape');
      },
      deserialize: () => ({ decoded: true }),
    };
    store.getState().setInstruments([picky]);
    expect(store.getState().trials[0]).toBe(before);
    warn.mockRestore();
  });

  describe('a trial opened on a setting its instrument has since renamed', () => {
    const renamed: Instrument = {
      ...small,
      defaultConfig: () => ({ width: 10, gap: 1 }),
      migrateConfig: (stored) => {
        const { size, ...rest } = stored as { size?: number };
        return size === undefined ? rest : { ...rest, width: size };
      },
    };
    const opened = () => ({ ...trial('a', 'Grid', { size: 40 }), configSeed: { size: 40 } });
    const resets = (store: ReturnType<typeof createLabStore>) => {
      expect(store.getState().trials[0]?.configSeed).toEqual({ width: 40 });
      store.getState().resetTrial('a', [renamed]);
      return store.getState().trials[0]?.config;
    };

    it('resets to it after a cold open', () => {
      const initial = { ...emptyDocument('auto'), trials: [opened()] };
      const store = createLabStore({ initial, instruments: [renamed] });
      expect(resets(store)).toEqual({ width: 40, gap: 1 });
    });

    it('resets to it after the instrument is replaced', () => {
      const store = createLabStore({ instruments: [small] });
      store.getState().addTrial(opened());
      store.getState().setInstruments([renamed]);
      expect(resets(store)).toEqual({ width: 40, gap: 1 });
    });
  });

  it('keeps a migration that changes only an entry of a Map in the config', () => {
    const keyed: Instrument = {
      ...small,
      name: 'Keyed',
      defaultConfig: () => ({ sizes: new Map([['a', 1]]) }),
    };
    const store = createLabStore({ instruments: [keyed] });
    store.getState().addTrial(trial('k', 'Keyed', { sizes: new Map([['a', 1]]) }));
    const migrated: Instrument = {
      ...keyed,
      migrateConfig: () => ({ sizes: new Map([['a', 2]]) }),
    };
    store.getState().setInstruments([migrated]);
    const config = store.getState().trials[0]?.config as { sizes: Map<string, number> } | undefined;
    expect(config?.sizes.get('a')).toBe(2);
  });

  it('is a no-op for the list it already holds', () => {
    const list = [small];
    const store = createLabStore({ instruments: list });
    const before = store.getState();
    store.getState().setInstruments(list);
    expect(store.getState()).toBe(before);
  });

  const mapped: Instrument = {
    ...small,
    name: 'Mapped',
    serialize: (s) => ({ seen: [...(s as { seen: Set<string> }).seen] }),
  };
  const mappedTrial = {
    id: 'm',
    instrumentName: 'Mapped',
    config: { size: 10 },
    state: { seen: new Set(['a']) },
    view: null,
  };

  it('keeps the hooks of an instrument that leaves the list while its trials remain', () => {
    const store = createLabStore({ instruments: [mapped] });
    store.getState().addTrial(mappedTrial);
    store.getState().setInstruments([]);
    store.getState().saveSnapshot('m', 'one');
    expect(store.getState().savedSnapshots[0]?.state).toEqual({ seen: ['a'] });
  });

  it('carries a trial across to an instrument that declares no serializer as a reload would', () => {
    const store = createLabStore({ instruments: [mapped] });
    store.getState().addTrial(mappedTrial);
    store.getState().setInstruments([{ ...small, name: 'Mapped' }]);
    expect(store.getState().trials[0]?.state).toEqual({ seen: ['a'] });
    store.getState().saveSnapshot('m', 'one');
    expect(store.getState().savedSnapshots[0]?.state).toEqual({ seen: ['a'] });
  });

  it('changes neither hooks nor state when a new default config throws', () => {
    const store = createLabStore({ instruments: [small, other] });
    store.getState().addTrial(trial('a', 'Grid', { size: 4 }));
    const before = store.getState();
    const hooks = store.getState().instrumentHooks();
    const broken: Instrument = {
      ...small,
      defaultConfig: () => {
        throw new Error('boom');
      },
    };
    expect(() => store.getState().setInstruments([broken, mapped])).toThrow('boom');
    expect(store.getState()).toBe(before);
    expect(store.getState().instrumentHooks()).toBe(hooks);
  });
});
