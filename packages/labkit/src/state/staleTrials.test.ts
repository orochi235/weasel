import { createMemoryAdapter } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Instrument } from '../instrument/types';
import { labPrefix, trialRecord } from './labRecords';
import { openLabStore } from './openLabStore';

const P = labPrefix('test');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** State `{ seen: Set }`, stored as an array. */
const setty: Instrument = {
  name: 'Setty',
  initialState: () => ({ seen: new Set(['a']) }),
  render: () => null,
  serialize: (st) => ({ seen: [...(st as { seen: Set<string> }).seen] }),
  deserialize: (data) => ({ seen: new Set((data as { seen: string[] }).seen) }),
};

/** A definition that reads only `{ list: string[] }`, and writes `{ list }` from `{ items }`. */
const picky: Instrument = {
  ...setty,
  serialize: (st) => ({ list: (st as { items: string[] }).items }),
  deserialize: (data) => {
    const list = (data as { list?: unknown }).list;
    if (!Array.isArray(list)) throw new Error('unreadable');
    return { items: list };
  },
};

/** A later definition that reads the first one's form. */
const later: Instrument = {
  ...setty,
  serialize: (st) => ({ seen: (st as { items: string[] }).items }),
  deserialize: (data) => ({ items: (data as { seen: string[] }).seen }),
};

afterEach(() => {
  vi.restoreAllMocks();
});

async function openWithTrial(backing: Map<string, unknown>) {
  const opened = await openLabStore({
    storageKey: 'test',
    storage: createMemoryAdapter(backing),
    instruments: [setty],
  });
  opened.store.getState().addTrial({
    id: 's',
    instrumentName: 'Setty',
    config: {},
    state: { seen: new Set(['a']) },
    view: null,
  });
  await opened.records.flush();
  return opened;
}

describe('a trial whose state a replaced definition cannot read', () => {
  it('writes no record and takes no snapshot, and still reloads under the old definition', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const opened = await openWithTrial(backing);
    opened.store.getState().setInstruments([picky]);
    opened.store.getState().setTrialTitle('s', 'renamed');
    opened.store.getState().saveSnapshot('s', 'one');
    expect(opened.store.getState().savedSnapshots).toEqual([]);
    await opened.records.flush();
    expect(backing.get(P + trialRecord('s'))).toMatchObject({ state: { seen: ['a'] } });
    expect(backing.get(P + trialRecord('s'))).not.toHaveProperty('title');
    await opened.close();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('refusing to snapshot'));

    const again = await openLabStore({
      storageKey: 'test',
      storage: createMemoryAdapter(backing),
      instruments: [setty],
    });
    const state = again.store.getState().trials[0]?.state as { seen: Set<string> };
    expect([...state.seen]).toEqual(['a']);
    await again.close();
  });

  it('converts from the definition its state belongs to once a later one can read it, and writes again', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const opened = await openWithTrial(backing);
    opened.store.getState().setInstruments([picky]);
    opened.store.getState().setInstruments([later]);
    expect(opened.store.getState().trials[0]?.state).toEqual({ items: ['a'] });
    opened.store.getState().setTrialTitle('s', 'renamed');
    await opened.records.flush();
    expect(backing.get(P + trialRecord('s'))).toMatchObject({
      title: 'renamed',
      state: { seen: ['a'] },
    });
    await opened.close();
  });

  it('writes again once a reset replaces its state', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const opened = await openWithTrial(backing);
    const fresh: Instrument = { ...picky, initialState: () => ({ items: ['z'] }) };
    opened.store.getState().setInstruments([fresh]);
    opened.store.getState().resetTrial('s', [fresh]);
    await opened.records.flush();
    expect(backing.get(P + trialRecord('s'))).toMatchObject({ state: { list: ['z'] } });
    await opened.close();
  });

  it('still deletes its record when it closes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const opened = await openWithTrial(backing);
    opened.store.getState().setInstruments([picky]);
    opened.store.getState().removeTrial('s');
    await opened.records.flush();
    await wait(0);
    expect(backing.has(P + trialRecord('s'))).toBe(false);
    await opened.close();
  });
});

it('keeps a rejected snapshot without loading its old config into an upgraded trial', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const opened = await openWithTrial(new Map());
  const state = opened.store.getState;
  state().updateTrialConfig('s', 'reject', true);
  state().saveSnapshot('s', 'legacy');
  const id = state().savedSnapshots[0]?.id ?? '';
  state().updateTrialConfig('s', 'reject', false);
  state().setInstruments([
    {
      ...setty,
      migrateConfig: (config) => {
        if ((config as { reject?: boolean }).reject) throw new Error('legacy snapshot');
        return config;
      },
    },
  ]);
  state().loadSnapshot(id, 's');
  expect(state().savedSnapshots.map((snapshot) => snapshot.id)).toEqual([id]);
  expect(state().trials[0]?.config).toEqual({ reject: false });
  state().setInstruments([{ ...setty }]);
  state().loadSnapshot(id, 's');
  expect(state().trials[0]?.config).toEqual({ reject: true });
  await opened.close();
});

it('leaves trial writability unchanged when a later definition aborts a swap', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const opened = await openWithTrial(new Map());
  const state = opened.store.getState;
  const other: Instrument = { ...setty, name: 'Other' };
  state().setInstruments([setty, other]);
  state().addTrial({
    id: 'other',
    instrumentName: 'Other',
    config: {},
    state: { seen: new Set() },
    view: null,
  });
  expect(() =>
    state().setInstruments([
      picky,
      {
        ...other,
        defaultConfig: () => {
          throw new Error('bad defaults');
        },
      },
    ]),
  ).toThrow('bad defaults');
  state().saveSnapshot('s', 'still writable');
  expect(state().savedSnapshots.map(({ name }) => name)).toEqual(['still writable']);
  await opened.close();
});
