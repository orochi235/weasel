import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import type { TrialHistorySource } from '../trial/trialHistory';
import { CURRENT_DOCUMENT_VERSION, labDocumentKey } from './document';
import { LAYOUT_RECORD, labPrefix, META_RECORD, trialRecord } from './labRecords';
import { openLabStore } from './openLabStore';
import { holdOwnUndo, ownUndoOf } from './ownUndo';

const P = labPrefix('test');
const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const trial = (id: string) => ({ id, instrumentName: 'T', config: {}, state: {}, view: VIEW });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('bindLabStore — a newer labkit', () => {
  it('stops writing when a newer meta overrules a queued mode change', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const opened = await openLabStore({
      storageKey: 'test',
      storage: createMemoryAdapter(backing),
    });
    opened.store.getState().setMode('dark');
    const newer = { version: CURRENT_DOCUMENT_VERSION + 1, mode: 'light' };
    await createMemoryAdapter(backing).set(P + META_RECORD, newer);
    await wait(600);
    expect(backing.get(P + META_RECORD)).toEqual(newer);
    expect(opened.records.writable).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/newer labkit/));
    await opened.close();
  });
});

describe('bindLabStore — records that stopped writing', () => {
  it('puts nothing in records opened from a newer labkit, so closing reports no lost write', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    backing.set(P + META_RECORD, { version: CURRENT_DOCUMENT_VERSION + 1, mode: 'auto' });
    const opened = await openLabStore({
      storageKey: 'test',
      storage: createMemoryAdapter(backing),
    });
    opened.store
      .getState()
      .addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    expect(opened.records.has(trialRecord('w1'))).toBe(false);
    expect(await opened.close()).toBe(true);
  });
});

describe('bindLabStore — a change heard while the lab is read', () => {
  it('reaches the store, though it landed before the store was bound', async () => {
    const backing = new Map<string, unknown>();
    backing.set(labDocumentKey('test'), JSON.stringify({ version: 3, trials: [trial('w1')] }));
    const memory = createMemoryAdapter(backing);
    const other = createMemoryAdapter(backing);
    const slow: StorageAdapter = {
      ...memory,
      get: async (key) => {
        const value = await memory.get(key);
        if (key === labDocumentKey('test')) {
          await other.set(P + trialRecord('x'), { ...trial('x'), order: 5 });
          await wait(0);
        }
        return value;
      },
    };
    const opened = await openLabStore({ storageKey: 'test', storage: slow });
    expect(opened.store.getState().trials.map((t) => t.id)).toEqual(['w1', 'x']);
    await opened.close();
  });
});

describe('bindLabStore — an edit made as a late read merges', () => {
  it('is written, though a store subscriber made it before the store was bound', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const first = await openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing) });
    first.store.getState().addTrial(trial('s1'));
    await first.close();
    const memory = createMemoryAdapter(backing);
    const storage: StorageAdapter = {
      ...memory,
      list: vi.fn(memory.list).mockImplementationOnce(async () => {
        throw new Error('storage is away');
      }),
    };
    const opened = await openLabStore({ storageKey: 'test', storage });
    const off = opened.store.subscribe((s) => {
      if (!s.trials.some((t) => t.id === 's1' && t.title !== 'named')) return;
      opened.store.setState({
        trials: s.trials.map((t) => (t.id === 's1' ? { ...t, title: 'named' } : t)),
      });
    });
    await opened.records.read();
    await wait(10);
    off();
    await opened.close();
    expect(backing.get(P + trialRecord('s1'))).toMatchObject({ title: 'named' });
  });
});

describe('bindLabStore — a first write that throws', () => {
  it('leaves nothing bound when a late read binds a trial whose serializer throws', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const memory = createMemoryAdapter();
    const storage: StorageAdapter = {
      ...memory,
      list: vi.fn(memory.list).mockImplementationOnce(async () => {
        throw new Error('storage is away');
      }),
    };
    const serialize = vi.fn(() => {
      throw new Error('cannot serialize');
    });
    const broken: Instrument = {
      name: 'T',
      defaultConfig: () => ({}),
      initialState: () => ({}),
      render: () => null,
      serialize,
    };
    const opened = await openLabStore({ storageKey: 'test', storage, instruments: [broken] });
    opened.store
      .getState()
      .addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    await opened.records.read();
    await wait(10);
    await opened.close();
    serialize.mockClear();
    opened.store.getState().updateTrialState('w1', { n: 2 });
    expect(serialize).not.toHaveBeenCalled();
  });
});

describe('bindLabStore — an edit made in answer to another tab', () => {
  it('writes and sends a change a subscriber makes while a remote write applies', async () => {
    const backing = new Map<string, unknown>();
    const a = await openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing) });
    const b = await openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing) });
    a.store.subscribe((state, prev) => {
      if (state.trials !== prev.trials && state.trials.length > 0 && !state.layout.seen) {
        a.store.getState().setLayout({ seen: true });
      }
    });
    b.store
      .getState()
      .addTrial({ id: 'w1', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    await b.records.flush();
    await wait(10);
    expect(a.store.getState().layout).toEqual({ seen: true });
    await a.records.flush();
    expect(backing.get(P + LAYOUT_RECORD)).toEqual({ seen: true });
    await wait(10);
    expect(b.store.getState().layout).toEqual({ seen: true });
    await a.close();
    await b.close();
  });
});

describe("bindLabStore — another tab's trial with no instrument history", () => {
  function source(): TrialHistorySource & { clear: ReturnType<typeof vi.fn> } {
    let steps = 3;
    return {
      canUndo: () => steps > 0,
      canRedo: () => false,
      undo: () => {},
      redo: () => {},
      subscribe: () => () => {},
      record: () => {},
      serialize: () => ({ steps }),
      clear: vi.fn(() => {
        steps = 0;
      }),
    };
  }

  const plain: Instrument = {
    name: 'T',
    defaultConfig: () => ({}),
    initialState: () => ({}),
    render: () => null,
  };

  async function twoTabs() {
    const backing = new Map<string, unknown>();
    const a = await openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing) });
    const b = await openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing) });
    a.store
      .getState()
      .addTrial({ id: 't', instrumentName: 'T', config: {}, state: {}, view: VIEW });
    return { a, b, backing };
  }

  it('clears the history mounted here, writing nothing back', async () => {
    const { a, b, backing } = await twoTabs();
    const held = source();
    holdOwnUndo(a.store, 't', held);
    a.store.getState().updateTrialState('t', { n: 1 });
    await a.records.flush();
    await wait(10);
    b.store.getState().resetTrial('t', [plain]);
    await b.records.flush();
    await wait(10);
    expect(held.clear).toHaveBeenCalled();
    await a.records.flush();
    expect(backing.get(P + trialRecord('t'))).not.toHaveProperty('undo');
    await a.close();
    await b.close();
  });

  it('drops the history parked here', async () => {
    const { a, b } = await twoTabs();
    holdOwnUndo(a.store, 't', source())();
    a.store.getState().updateTrialState('t', { n: 1 });
    await a.records.flush();
    await wait(10);
    b.store.getState().resetTrial('t', [plain]);
    await b.records.flush();
    await wait(10);
    expect(ownUndoOf(a.store, 't')).toBeUndefined();
    await a.close();
    await b.close();
  });
});
