import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import type { Instrument, InstrumentList } from '../instrument/types';
import type { TrialRecord } from '../state/types';
import { openStoredLab, openUnstoredLab, presentStorageKey } from './openLab';

const counter: Instrument<{ count: number }, { n: number }> = {
  name: 'Counter',
  defaultConfig: () => ({ n: 1 }),
  initialState: (config) => ({ count: config.n * 10 }),
  render: () => null,
};
const other: Instrument<{ k: string }, { k: string }> = {
  name: 'Other',
  defaultConfig: () => ({ k: 'a' }),
  initialState: (config) => ({ k: config.k }),
  render: () => null,
};
const instruments = [counter, other] as unknown as InstrumentList;
const base = { instruments, opening: ['Counter'] };

describe('presentStorageKey', () => {
  it('keeps a presented lab apart from the full one', () => {
    expect(presentStorageKey('rosee')).toBe('rosee:present');
  });
});

describe('opening a presented lab', () => {
  it('opens one trial on the seed', () => {
    const { store } = openUnstoredLab(base, {
      instrument: 'Other',
      config: { k: 'b' },
    });
    const trials = store.getState().trials;
    expect(trials).toHaveLength(1);
    expect(trials[0]).toMatchObject({
      instrumentName: 'Other',
      config: { k: 'b' },
      state: { k: 'b' },
    });
  });

  it('takes a seeded state and view over the ones the config would give', () => {
    const { store } = openUnstoredLab(base, { config: { n: 2 }, state: { count: 7 }, view: 'v' });
    expect(store.getState().trials[0]).toMatchObject({
      instrumentName: 'Counter',
      config: { n: 2 },
      state: { count: 7 },
      view: 'v',
    });
  });

  it("keeps a returning visitor's trial while the seed is unchanged", async () => {
    const storage = createMemoryAdapter();
    const seed = { config: { n: 2 } };
    const first = await openStoredLab(base, 'lab', storage, seed);
    const id = first.store.getState().trials[0]?.id;
    first.store.getState().updateTrialState(id as string, { count: 99 });
    await first.close();

    const second = await openStoredLab(base, 'lab', storage, { config: { n: 2 } });
    expect(second.store.getState().trials).toHaveLength(1);
    expect(second.store.getState().trials[0]).toMatchObject({ id, state: { count: 99 } });
    await second.close();
  });

  it('reopens the trial on a seed that changed', async () => {
    const storage = createMemoryAdapter();
    const first = await openStoredLab(base, 'lab', storage, { config: { n: 2 } });
    await first.close();

    const second = await openStoredLab(base, 'lab', storage, { config: { n: 3 } });
    const trials = second.store.getState().trials;
    expect(trials).toHaveLength(1);
    expect(trials[0]).toMatchObject({ config: { n: 3 }, state: { count: 30 } });
    await second.close();

    const third = await openStoredLab(base, 'lab', storage, { config: { n: 3 } });
    expect(third.store.getState().trials[0]?.id).toBe(trials[0]?.id);
    await third.close();
  });
});

/** A memory adapter whose writes land 20 ms after they are made, in order. */
function lateWrites(): StorageAdapter {
  const memory = createMemoryAdapter();
  let last = Promise.resolve();
  const later = (write: () => Promise<void>): Promise<void> => {
    const landed = last.then(() => new Promise<void>((r) => setTimeout(r, 20))).then(write);
    last = landed.catch(() => {});
    return landed;
  };
  return {
    ...memory,
    set: (key, value) => later(() => memory.set(key, value)),
    delete: (key) => later(() => memory.delete(key)),
  };
}

describe('presenting with an empty opening and no seeded instrument', () => {
  it('opens no trial', () => {
    const { store } = openUnstoredLab({ instruments, opening: [] }, {});
    expect(store.getState().trials).toEqual([]);
  });

  it('drops a trial stored under another seed', async () => {
    const storage = createMemoryAdapter();
    const first = await openStoredLab(base, 'lab', storage, { config: { n: 2 } });
    expect(first.store.getState().trials).toHaveLength(1);
    await first.close();
    const second = await openStoredLab({ instruments, opening: [] }, 'lab', storage, {});
    expect(second.store.getState().trials).toEqual([]);
    await second.close();
  });

  it('still throws for a seed naming an unknown instrument', () => {
    expect(() => openUnstoredLab({ instruments, opening: [] }, { instrument: 'Gone' })).toThrow(
      /Gone/,
    );
  });
});

describe('a presentation whose records are read late', () => {
  /** `backing`'s storage, unable to list at the first try. */
  function away(backing: Map<string, unknown>): StorageAdapter {
    const memory = createMemoryAdapter(backing);
    let failed = false;
    return {
      ...memory,
      list: async (prefix) => {
        if (failed) return memory.list(prefix);
        failed = true;
        throw new Error('storage is away');
      },
    };
  }
  const settle = () => new Promise((r) => setTimeout(r, 0));

  it('keeps the stored trial opened on this same seed, and drops the provisional one', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const seed = { config: { n: 2 } };
    const first = await openStoredLab(base, 'lab', createMemoryAdapter(backing), seed);
    const id = first.store.getState().trials[0]?.id as string;
    first.store.getState().updateTrialState(id, { count: 99 });
    await first.close();

    const late = await openStoredLab(base, 'lab', away(backing), seed);
    await late.records.read();
    await settle();
    expect(late.store.getState().trials).toHaveLength(1);
    expect(late.store.getState().trials[0]).toMatchObject({ id, state: { count: 99 } });
    await late.close();
    vi.restoreAllMocks();
  });

  it('keeps only the trial opened on a changed seed, and stores that seed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const first = await openStoredLab(base, 'lab', createMemoryAdapter(backing), {
      config: { n: 2 },
    });
    const old = first.store.getState().trials[0]?.id;
    await first.close();

    const late = await openStoredLab(base, 'lab', away(backing), { config: { n: 3 } });
    const provisional = late.store.getState().trials[0]?.id;
    await late.records.read();
    await settle();
    expect(late.store.getState().trials.map((t) => t.id)).toEqual([provisional]);
    expect(provisional).not.toBe(old);
    await late.close();

    const again = await openStoredLab(base, 'lab', createMemoryAdapter(backing), {
      config: { n: 3 },
    });
    expect(again.store.getState().trials.map((t) => t.id)).toEqual([provisional]);
    await again.close();
    vi.restoreAllMocks();
  });
});

describe('a seed that gives `state` as undefined', () => {
  it('is a different seed from one that leaves it out', async () => {
    const storage = createMemoryAdapter();
    const first = await openStoredLab(base, 'lab', storage, {});
    expect(first.store.getState().trials[0]?.state).toEqual({ count: 10 });
    await first.close();
    const second = await openStoredLab(base, 'lab', storage, { state: undefined });
    expect(second.store.getState().trials[0]?.state).toBeUndefined();
    await second.close();
  });
});

describe('reopening a stored lab while its last close is still writing', () => {
  it('reads the edits that close is sending', async () => {
    const storage = lateWrites();
    const first = await openStoredLab(base, 'lab', storage);
    const [trial] = first.store.getState().trials;
    first.store.getState().addTrial({ ...(trial as TrialRecord), id: 'added' });
    const closing = first.close();
    const second = await openStoredLab(base, 'lab', storage);
    expect(second.store.getState().trials.map((t) => t.id)).toContain('added');
    await closing;
    await second.close();
  });

  it('reads the state a presentation was left in', async () => {
    const storage = lateWrites();
    const key = presentStorageKey('lab');
    const seed = { config: { n: 2 } };
    const first = await openStoredLab(base, key, storage, seed);
    const id = first.store.getState().trials[0]?.id as string;
    first.store.getState().updateTrialState(id, { count: 99 });
    const closing = first.close();
    const second = await openStoredLab(base, key, storage, seed);
    expect(second.store.getState().trials[0]).toMatchObject({ id, state: { count: 99 } });
    await closing;
    await second.close();
  });
});

describe('a stored lab whose seed cannot open', () => {
  it('lets go of its records', async () => {
    const memory = createMemoryAdapter();
    let listening = 0;
    const storage: StorageAdapter = {
      ...memory,
      subscribe: (prefix, on) => {
        listening += 1;
        const off = memory.subscribe?.(prefix, on);
        return () => {
          listening -= 1;
          off?.();
        };
      },
    };
    await expect(openStoredLab(base, 'lab', storage, { instrument: 'Gone' })).rejects.toThrow(
      /Gone/,
    );
    expect(listening).toBe(0);
  });
});

describe('opening an unstored lab', () => {
  // <Lab> opens one during render, so a render React throws away must leave nothing behind to remove.
  it('adds no listener to the page', () => {
    const onWindow = vi.spyOn(window, 'addEventListener');
    const onDocument = vi.spyOn(document, 'addEventListener');
    openUnstoredLab(base);
    expect([...onWindow.mock.calls, ...onDocument.mock.calls].map(([type]) => type)).toEqual([]);
    onWindow.mockRestore();
    onDocument.mockRestore();
  });
});
