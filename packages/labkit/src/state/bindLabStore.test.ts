import {
  createMemoryAdapter,
  createRecordCache,
  type RecordChange,
  type StorageAdapter,
} from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import type { TrialHistorySource } from '../trial/trialHistory';
import { bindLabStore } from './bindLabStore';
import { CURRENT_DOCUMENT_VERSION, labDocumentKey } from './document';
import { LAYOUT_RECORD, labPrefix, META_RECORD, trialRecord } from './labRecords';
import { openLabStore } from './openLabStore';
import { holdOwnUndo, ownUndoOf } from './ownUndo';
import { createLabStore } from './store';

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

describe('bindLabStore — records from an older labkit read late', () => {
  /** A version-4 lab of trials `a` and `b` whose first read fails. */
  async function late() {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    backing.set(P + trialRecord('a'), { ...trial('a'), title: 'old', order: 0 });
    backing.set(P + trialRecord('b'), { ...trial('b'), title: 'old', order: 1 });
    backing.set(P + META_RECORD, { version: 4, mode: 'light' });
    const memory = createMemoryAdapter(backing);
    const storage: StorageAdapter = {
      ...memory,
      list: vi.fn(memory.list).mockImplementationOnce(async () => {
        throw new Error('storage is away');
      }),
    };
    const opened = await openLabStore({ storageKey: 'test', storage });
    const arrive = async () => {
      await opened.records.read();
      await wait(10);
      await opened.close();
    };
    return { backing, store: opened.store, arrive };
  }

  it('keep an edit, a removal, and a mode a subscriber answers the merge with', async () => {
    const { backing, store, arrive } = await late();
    let answered = false;
    store.subscribe((s) => {
      if (answered || s.trials.length < 2) return;
      answered = true;
      s.setTrialTitle('a', 'new');
      s.removeTrial('b');
      s.setMode('dark');
    });
    await arrive();
    expect(answered).toBe(true);
    const again = await openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing) });
    const { trials, mode } = again.store.getState();
    expect(trials.map((t) => [t.id, t.title])).toEqual([['a', 'new']]);
    expect(mode).toBe('dark');
    expect(backing.get(P + META_RECORD)).toEqual({
      version: CURRENT_DOCUMENT_VERSION,
      mode: 'dark',
    });
    await again.close();
  });
});

describe('bindLabStore — what binding writes', () => {
  /** A store of trials `a` and `b` over their records, the first two arguments of a binding. */
  function unbound() {
    const records = createRecordCache({ storage: createMemoryAdapter(), prefix: P });
    const store = createLabStore();
    for (const id of ['a', 'b']) store.getState().addTrial(trial(id));
    const rewrite: [string, unknown][] = [
      [trialRecord('a'), { ...trial('a'), order: 0 }],
      [trialRecord('b'), { ...trial('b'), order: 1 }],
      [META_RECORD, { version: CURRENT_DOCUMENT_VERSION, mode: 'auto' }],
    ];
    const orders = new Map([
      ['a', 0],
      ['b', 1],
    ]);
    return { records, store, rewrite, orders };
  }

  it('keeps an edit made in answer to a change heard before binding over the rewrite', async () => {
    const { records, store, rewrite, orders } = unbound();
    store.subscribe((s) => {
      if (s.layout.x && !s.trials[0]?.title) s.setTrialTitle('a', 'new');
    });
    const heard: RecordChange[] = [{ name: LAYOUT_RECORD, value: { x: 1 }, origin: 'remote' }];
    bindLabStore(store, records, { orders, rewrite, heard })();
    expect(records.get(trialRecord('a'))).toMatchObject({ title: 'new' });
    await records.close();
  });

  it('advances an older meta version while keeping the mode heard before binding', async () => {
    const { records, store, rewrite, orders } = unbound();
    const value = { version: CURRENT_DOCUMENT_VERSION - 1, mode: 'dark' };
    records.seed([[META_RECORD, value]]);
    const heard: RecordChange[] = [{ name: META_RECORD, value, origin: 'remote' }];
    bindLabStore(store, records, { orders, rewrite, heard })();
    expect(store.getState().mode).toBe('dark');
    expect(records.get(META_RECORD)).toEqual({ version: CURRENT_DOCUMENT_VERSION, mode: 'dark' });
    await records.close();
  });

  it("sends none of the rewrite when a newer labkit's meta was heard before binding", async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const { store, rewrite, orders } = unbound();
    const records = createRecordCache({ storage: createMemoryAdapter(backing), prefix: P });
    const newer = { version: CURRENT_DOCUMENT_VERSION + 1, mode: 'auto' };
    const heard: RecordChange[] = [{ name: META_RECORD, value: newer, origin: 'remote' }];
    bindLabStore(store, records, { orders, rewrite, heard })();
    await records.close();
    expect(records.writable).toBe(false);
    expect(backing.size).toBe(0);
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

  it("drops the history parked here when the other tab's trial brings a newer one", async () => {
    const { a, b, backing } = await twoTabs();
    holdOwnUndo(a.store, 't', source())();
    a.store.getState().updateTrialState('t', { n: 1 });
    await a.records.flush();
    await wait(10);
    b.store.setState((s) => ({
      trials: s.trials.map((t) => ({ ...t, undo: { own: { steps: 9 } } })),
    }));
    await b.records.flush();
    await wait(10);
    a.store.getState().setTrialTitle('t', 'named');
    await a.records.flush();
    expect(backing.get(P + trialRecord('t'))).toMatchObject({
      title: 'named',
      undo: { own: { steps: 9 } },
    });
    await a.close();
    await b.close();
  });

  it.each(['mounted', 'parked'])(
    'retires a %s history when a late read replaces its trial',
    async (where) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const backing = new Map<string, unknown>();
      const first = await openLabStore({
        storageKey: 'test',
        storage: createMemoryAdapter(backing),
      });
      first.store.getState().addTrial(trial('t'));
      await first.close();
      const memory = createMemoryAdapter(backing);
      const storage: StorageAdapter = {
        ...memory,
        list: vi.fn(memory.list).mockImplementationOnce(async () => {
          throw new Error('storage is away');
        }),
      };
      const opened = await openLabStore({ storageKey: 'test', storage });
      opened.store.getState().addTrial(trial('t'));
      const held = source();
      const release = holdOwnUndo(opened.store, 't', held);
      if (where === 'parked') release();
      await opened.records.read();
      await wait(10);
      expect(held.canUndo()).toBe(where === 'parked');
      expect(ownUndoOf(opened.store, 't')).toEqual(
        where === 'parked' ? undefined : { data: { steps: 0 } },
      );
      await opened.close();
    },
  );
});

it('keeps incoming instrument undo when a subscriber renames the replaced trial', async () => {
  const backing = new Map<string, unknown>();
  const opened = await openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing) });
  const { store } = opened;
  store.getState().addTrial(trial('t'));
  const release = holdOwnUndo(store, 't', {
    canUndo: () => true,
    canRedo: () => false,
    undo: () => {},
    redo: () => {},
    subscribe: () => () => {},
    record: () => {},
    serialize: () => ({ step: 'old' }),
  });
  await opened.records.flush();
  const off = store.subscribe((state) => {
    if (state.trials[0]?.title === 'remote') state.setTrialTitle('t', 'renamed');
  });
  await createMemoryAdapter(backing).set(P + trialRecord('t'), {
    ...trial('t'),
    title: 'remote',
    undo: { own: { step: 'incoming' } },
  });
  await wait(0);
  expect(opened.records.get(trialRecord('t'))).toMatchObject({
    title: 'renamed',
    undo: { own: { step: 'incoming' } },
  });
  off();
  release();
  await opened.close();
});
