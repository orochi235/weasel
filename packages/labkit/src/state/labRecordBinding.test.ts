import { createMemoryAdapter, type StorageAdapter, type StorageChange } from '@weasel-js/storage';
import { afterEach, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import { CURRENT_DOCUMENT_VERSION, labDocumentKey } from './document';
import {
  labPrefix,
  META_RECORD,
  saveRecord,
  trialRecord,
  UNDOCK_RECORD,
  valueRecord,
} from './labRecords';
import { holdRecords } from './labStorage';
import { openLab } from './openLabStore';
import { panelKey } from './undock';

const prefix = labPrefix('test');
const trial = (id: string, state: object = {}) => ({
  id,
  instrumentName: 'T',
  config: {},
  state,
  view: null,
});
const open = (storage: StorageAdapter, instruments?: Instrument[]) =>
  openLab({ storageKey: 'test', storage, ...(instruments ? { instruments } : {}) });
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const codec: Instrument = {
  name: 'T',
  initialState: () => ({ valid: true }),
  render: () => null,
  deserialize: (state) => {
    if (!(state as { valid?: boolean }).valid) throw new Error('unreadable');
    return state;
  },
};

function away(backing = new Map<string, unknown>()): StorageAdapter {
  const memory = createMemoryAdapter(backing);
  return {
    ...memory,
    list: vi.fn(memory.list).mockRejectedValueOnce(new Error('storage is away')),
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

it.each([true, false])('persists a stale trial reorder (moves first: %s)', async (movesFirst) => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const storage = createMemoryAdapter();
  const lab = await open(storage);
  const stale = trial(movesFirst ? 'z' : 'a');
  const readable = trial(movesFirst ? 'a' : 'z', { valid: true });
  const initial = movesFirst ? [readable, stale] : [stale, readable];
  for (const t of initial) lab.store.getState().addTrial(t);
  await lab.records.flush();
  lab.store.getState().setInstruments([codec]);
  lab.store.setState((state) => ({ trials: [...state.trials].reverse() }));
  await lab.close();
  const again = await open(storage);
  expect(again.store.getState().trials.map((t) => t.id)).toEqual(
    [...initial].reverse().map((t) => t.id),
  );
  expect(again.records.get(trialRecord(stale.id))).toMatchObject({ state: {} });
  await again.close();
});

it('backfills trial order without overwriting a sibling holder’s edit', async () => {
  const backing = new Map<string, unknown>([
    [prefix + META_RECORD, { version: CURRENT_DOCUMENT_VERSION, mode: 'auto' }],
    [prefix + trialRecord('a'), { ...trial('a'), order: 0 }],
    [prefix + trialRecord('b'), { ...trial('b'), title: 'old' }],
  ]);
  const storage = createMemoryAdapter(backing);
  const lab = await open(storage);
  const peer = await holdRecords(storage, prefix);
  peer.set(trialRecord('b'), { ...trial('b'), title: 'peer edit' });
  lab.store.getState().setTrialTitle('a', 'local edit');
  expect(lab.records.get(trialRecord('b'))).toMatchObject({ title: 'peer edit', order: 1 });
  await peer.close();
  await lab.close();
});

it('ignores the whole newer batch when its meta conflicts with a queued mode', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  let receive: ((changes: StorageChange[]) => void) | undefined;
  const storage: StorageAdapter = {
    ...createMemoryAdapter(),
    subscribe: (_prefix, listener) => {
      receive = listener;
      return () => {};
    },
  };
  const lab = await open(storage);
  lab.store.getState().setMode('dark');
  receive?.([
    [prefix + META_RECORD, { version: CURRENT_DOCUMENT_VERSION + 1, mode: 'light' }],
    [prefix + trialRecord('a'), trial('a')],
  ]);
  expect(lab.records.writable).toBe(false);
  expect(lab.store.getState().trials).toEqual([]);
  await lab.close();
});

it('stops persisting store edits synchronously when a bound lab closes', async () => {
  const backing = new Map<string, unknown>();
  const lab = await open(createMemoryAdapter(backing));
  lab.store.getState().setMode('light');
  const sent = lab.close();
  lab.store.getState().setMode('dark');
  expect(await sent).toBe(true);
  expect(backing.get(prefix + META_RECORD)).toMatchObject({ mode: 'light' });
});

it('leaves other holders writable when the late lab cannot serialize its work', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const storage = away();
  const lab = await open(storage, [
    {
      ...codec,
      serialize: () => {
        throw new Error('cannot serialize');
      },
    },
  ]);
  const peer = await holdRecords(storage, prefix);
  lab.store.getState().addTrial(trial('a'));
  await lab.records.read();
  await lab.whenRead();
  expect(peer.writable).toBe(true);
  peer.set('value', 'saved');
  expect(await peer.flush()).toBe(true);
  expect(await storage.get(`${prefix}value`)).toBe('saved');
  expect(await lab.close()).toBe(false);
  await peer.close();
});

it('persists the newest mode when a record subscriber edits during a write', async () => {
  const lab = await open(createMemoryAdapter());
  lab.store.getState().addTrial(trial('a'));
  const off = lab.records.subscribe((changes) => {
    if (changes.some(({ name }) => name === trialRecord('a')))
      lab.store.getState().setMode('light');
  });
  lab.store.setState((state) => ({
    mode: 'dark',
    trials: state.trials.map((t) => ({ ...t, title: 'changed' })),
  }));
  expect(lab.records.get(META_RECORD)).toMatchObject({ mode: 'light' });
  off();
  await lab.close();
});

it('persists one trial edit from a subscriber registered before late binding', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const serialize = vi.fn((state: unknown) => state);
  const lab = await open(away(), [{ ...codec, serialize }]);
  lab.store.getState().addTrial(trial('a', { valid: true }));
  lab.store.subscribe((state) => {
    if (state.mode === 'dark' && !state.trials[0]?.title) state.setTrialTitle('a', 'answer');
  });
  await lab.records.read();
  await lab.whenRead();
  serialize.mockClear();
  lab.store.getState().setMode('dark');
  expect(lab.records.get(trialRecord('a'))).toMatchObject({ title: 'answer' });
  expect(serialize).toHaveBeenCalledOnce();
  await lab.close();
});

it('keeps an unreadable trial’s undocked panels through remote repair and docks them on discard', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const backing = new Map<string, unknown>();
  const lab = await open(createMemoryAdapter(backing), [codec]);
  const peer = createMemoryAdapter(backing);
  lab.store.getState().addTrial(trial('a', { valid: true }));
  lab.store.getState().undockPanel('a', 'controls');
  await lab.records.flush();
  const key = prefix + trialRecord('a');
  await peer.set(key, trial('a'));
  await tick();
  expect(lab.store.getState().trials).toEqual([]);
  expect(lab.store.getState().undockedPanels).toHaveProperty(panelKey('a', 'controls'));
  await peer.set(key, trial('a', { valid: true }));
  await tick();
  expect(lab.store.getState().trials).toHaveLength(1);
  expect(lab.store.getState().undockedPanels).toHaveProperty(panelKey('a', 'controls'));
  await peer.set(key, trial('a'));
  await tick();
  lab.store.getState().discardUnreadable('trial', 'a');
  expect(lab.store.getState().undockedPanels).toEqual({});
  await lab.close();
});

it('keeps the saved panels of a trial that becomes unreadable on a late read', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const key = panelKey('a', 'saved');
  const panels = { [key]: { trialId: 'a', sectionId: 'saved', as: 'tile' } };
  const backing = new Map<string, unknown>([
    [prefix + META_RECORD, { version: CURRENT_DOCUMENT_VERSION, mode: 'auto' }],
    [prefix + trialRecord('a'), trial('a')],
    [prefix + UNDOCK_RECORD, panels],
  ]);
  const lab = await open(away(backing), [codec]);
  lab.store.getState().addTrial(trial('a', { valid: true }));
  lab.store.getState().undockPanel('a', 'local');
  await lab.records.read();
  await lab.whenRead();
  expect(lab.store.getState().undockedPanels).toHaveProperty(key);
  await lab.close();
  expect(backing.get(prefix + UNDOCK_RECORD)).toHaveProperty(key);
});

it('merges an early remote edit before publishing a late read to subscribers', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const backing = new Map<string, unknown>();
  const legacy = labDocumentKey('test');
  backing.set(legacy, JSON.stringify({ version: 3, trials: [trial('a')] }));
  const storage = away(backing);
  const get = storage.get;
  const peer = createMemoryAdapter(backing);
  storage.get = async (key) => {
    const value = await get(key);
    if (key === legacy) {
      await peer.set(prefix + trialRecord('a'), { ...trial('a'), title: 'remote', order: 4 });
      await peer.set(prefix + trialRecord('peer'), { ...trial('peer'), order: 10 });
      await tick();
    }
    return value;
  };
  const lab = await open(storage);
  lab.store.getState().addTrial(trial('built'));
  const off = lab.store.subscribe((state, previous) => {
    if (previous.trials.length === 1 && state.trials.length === 3)
      state.setTrialTitle('a', 'answer');
  });
  await lab.records.read();
  await lab.whenRead();
  expect(lab.store.getState().trials.map((t) => t.id)).toEqual(['a', 'peer', 'built']);
  expect(lab.store.getState().trials[0]?.title).toBe('answer');
  expect(lab.records.get(trialRecord('a'))).toMatchObject({ title: 'answer' });
  off();
  await lab.close();
});

it('sorts stored and locally built snapshots together on a late read', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const backing = new Map<string, unknown>([
    [prefix + META_RECORD, { version: CURRENT_DOCUMENT_VERSION, mode: 'auto' }],
    [
      prefix + saveRecord('b'),
      { ...trial('b'), name: 'stored', trialId: 'b', savedAt: Number.MAX_SAFE_INTEGER },
    ],
  ]);
  const lab = await open(away(backing));
  lab.store.getState().addTrial(trial('a'));
  lab.store.getState().saveSnapshot('a', 'built');
  await lab.records.read();
  await lab.whenRead();
  expect(lab.store.getState().savedSnapshots.map((s) => s.name)).toEqual(['built', 'stored']);
  await lab.close();
});

it('writes a late replacement even if its earlier local trial was marked stale', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const backing = new Map<string, unknown>([
    [prefix + META_RECORD, { version: CURRENT_DOCUMENT_VERSION, mode: 'auto' }],
    [prefix + trialRecord('a'), trial('a', { valid: true })],
  ]);
  const lab = await open(away(backing), [{ ...codec, deserialize: (state) => state }]);
  lab.store.getState().addTrial(trial('a'));
  lab.store.getState().setInstruments([codec]);
  await lab.records.read();
  await lab.whenRead();
  lab.store.getState().setTrialTitle('a', 'named');
  expect(lab.records.get(trialRecord('a'))).toMatchObject({ title: 'named' });
  await lab.close();
});

it('keeps a replacement for an unreadable trial and its scoped values', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const scoped = valueRecord('a', 'note');
  const storage = createMemoryAdapter(
    new Map<string, unknown>([
      [labDocumentKey('test'), { version: 3, trials: [trial('a')] }],
      [prefix + scoped, 'kept'],
    ]),
  );
  const lab = await open(storage, [codec]);
  expect(lab.store.getState().unreadable).toHaveLength(1);
  lab.store.getState().addTrial(trial('a', { valid: true }));
  expect(lab.store.getState().unreadable).toEqual([]);
  lab.store.getState().discardUnreadable('trial', 'a');
  await lab.close();

  const reopened = await open(storage, [codec]);
  expect(reopened.store.getState().trials).toHaveLength(1);
  expect(reopened.records.get(scoped)).toBe('kept');
  await reopened.close();
});

it('adopts the mode of a late legacy read even if its migration cannot be saved', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const storage = away(
    new Map([[labDocumentKey('test'), { version: 3, mode: 'dark', trials: [trial('a')] }]]),
  );
  const lab = await open({
    ...storage,
    set: async (key, value) => {
      if (key === prefix + META_RECORD) throw new Error('cannot persist meta');
      await storage.set(key, value);
    },
  });
  expect(lab.readAtOpen).toBe(false);
  await lab.records.read();
  await lab.whenRead();
  expect(lab.store.getState().trials).toHaveLength(1);
  expect(lab.store.getState().mode).toBe('dark');
  await lab.close();
});
