import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CURRENT_DOCUMENT_VERSION, labDocumentKey } from './document';
import { labStorageKey } from './helpers';
import { labPrefix, META_RECORD, trialRecord } from './labRecords';
import { type OpenLabStoreOptions, openLabStore } from './openLabStore';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
const P = labPrefix('test');

function trial(id: string, extra: Record<string, unknown> = {}) {
  return { id, instrumentName: 'T', config: {}, state: {}, view: VIEW, ...extra };
}

function open(backing: Map<string, unknown>, overrides: Partial<OpenLabStoreOptions> = {}) {
  return openLabStore({ storageKey: 'test', storage: createMemoryAdapter(backing), ...overrides });
}

const ids = (opened: { store: { getState(): { trials: { id: string }[] } } }) =>
  opened.store.getState().trials.map((t) => t.id);

/** A version-3 document, as the single-document labkit stored one. */
function storeV3(backing: Map<string, unknown>, doc: Record<string, unknown>) {
  backing.set(labDocumentKey('test'), JSON.stringify({ version: 3, ...doc }));
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('folding old storage — a record that does not land', () => {
  it('writes no meta, so the next open folds again and finds the trial', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w1'), trial('w2')], mode: 'auto' });
    const memory = createMemoryAdapter(backing);
    const dropsTrial: StorageAdapter = {
      ...memory,
      set: async (key, value) => {
        if (key === P + trialRecord('w2')) return;
        await memory.set(key, value);
      },
    };
    const first = await openLabStore({ storageKey: 'test', storage: dropsTrial });
    await first.close();
    expect(backing.has(P + META_RECORD)).toBe(false);
    expect(backing.has(labDocumentKey('test'))).toBe(true);

    const again = await open(backing);
    expect(ids(again)).toEqual(['w1', 'w2']);
    await again.close();
  });
});

describe("folding old storage — keys that are another lab's records", () => {
  it('leaves lab a\'s trial "layout" alone when lab a:trial looks for its old layout there', async () => {
    const backing = new Map<string, unknown>();
    const a = await openLabStore({ storageKey: 'a', storage: createMemoryAdapter(backing) });
    a.store.getState().addTrial(trial('layout', { state: { n: 1 } }));
    await a.close();
    const key = labPrefix('a') + trialRecord('layout');
    const kept = structuredClone(backing.get(key));

    const other = await openLabStore({
      storageKey: 'a:trial',
      storage: createMemoryAdapter(backing),
    });
    expect(other.store.getState().layout).toEqual({});
    await other.close();
    expect(backing.get(key)).toEqual(kept);
  });

  it("leaves lab a:b's layout alone when lab a%3Ab looks for its old layout there", async () => {
    const backing = new Map<string, unknown>();
    const ab = await openLabStore({ storageKey: 'a:b', storage: createMemoryAdapter(backing) });
    ab.store.getState().setLayout({ x: { h: 2 } });
    await ab.close();
    const key = `${labPrefix('a:b')}layout`;
    expect(key).toBe('lk:a%3Ab:layout');

    const other = await openLabStore({
      storageKey: 'a%3Ab',
      storage: createMemoryAdapter(backing),
    });
    expect(other.store.getState().layout).toEqual({});
    await other.close();
    expect(backing.get(key)).toEqual({ x: { h: 2 } });
  });
});

describe("folding old storage — another old lab's keys among this one's records", () => {
  const openKey = (backing: Map<string, unknown>, storageKey: string) =>
    openLabStore({ storageKey, storage: createMemoryAdapter(backing) });
  /** An old lab of one tile, `id`, laid out at height `h`, under keys that were never encoded. */
  function storeOld(backing: Map<string, unknown>, storageKey: string, id: string, h: number) {
    backing.set(labStorageKey(storageKey, 'workspaces'), JSON.stringify([trial(id)]));
    backing.set(labStorageKey(storageKey, 'layout'), JSON.stringify({ [id]: { h } }));
  }
  /** Open lab `storageKey`, check what it holds, and close it. */
  async function holds(
    backing: Map<string, unknown>,
    storageKey: string,
    trials: string[],
    layout: unknown,
  ) {
    const lab = await openKey(backing, storageKey);
    expect(ids(lab)).toEqual(trials);
    expect(lab.store.getState().layout).toEqual(layout);
    lab.store.getState().setMode('dark');
    expect(await lab.close()).toBe(true);
  }

  it('leaves lab a%3Ab its old layout when lab a:b opens first', async () => {
    const backing = new Map<string, unknown>();
    storeOld(backing, 'a%3Ab', 'w', 3);
    await holds(backing, 'a:b', [], {});
    await holds(backing, 'a%3Ab', ['w'], { w: { h: 3 } });
    await holds(backing, 'a:b', [], {});
  });

  it('keeps both layouts when both labs are old', async () => {
    const backing = new Map<string, unknown>();
    storeOld(backing, 'a%3Ab', 'w', 3);
    storeOld(backing, 'a:b', 'mine', 5);
    await holds(backing, 'a:b', ['mine'], { mine: { h: 5 } });
    await holds(backing, 'a%3Ab', ['w'], { w: { h: 3 } });
  });

  it('opens lab a without the old layout of lab a:trial as a trial', async () => {
    const backing = new Map<string, unknown>();
    storeOld(backing, 'a:trial', 'w', 3);
    // A substrate that parses hands an object back, which reads as a trial.
    backing.set(labStorageKey('a:trial', 'layout'), { w: { h: 3 } });
    await holds(backing, 'a', [], {});
    await holds(backing, 'a:trial', ['w'], { w: { h: 3 } });
  });

  it('opens lab a without the version-3 document of lab a:trial as a trial', async () => {
    const backing = new Map<string, unknown>();
    const doc = { version: 3, trials: [trial('w')], saves: [], layout: {}, mode: 'auto' };
    backing.set(labDocumentKey('a:trial'), doc);
    await holds(backing, 'a', [], {});
    await holds(backing, 'a:trial', ['w'], {});
  });

  it('stops writing when the other lab cannot be moved, leaving its keys', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    storeOld(backing, 'a%3Ab', 'w', 3);
    const memory = createMemoryAdapter(backing);
    const full: StorageAdapter = {
      ...memory,
      set: async () => {
        throw new Error('quota');
      },
    };
    const before = new Map(backing);
    const lab = await openLabStore({ storageKey: 'a:b', storage: full });
    expect(lab.records.writable).toBe(false);
    await lab.close();
    expect(backing).toEqual(before);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('could not move'));
  });
});

describe('folding old storage — two opens at once', () => {
  it('keeps an edit made after the first fold finished, rather than folding the old document over it', async () => {
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w1', { state: { n: 1 } })], mode: 'auto' });
    const memory = createMemoryAdapter(backing);
    let first: Promise<void> | null = null;
    const foldFirst = async () => {
      const a = await open(backing);
      a.store.getState().updateTrialState('w1', { n: 7 });
      await a.close();
    };
    const slow: StorageAdapter = {
      ...memory,
      get: async (key) => {
        const value = await memory.get(key);
        if (key === labDocumentKey('test')) {
          first ??= foldFirst();
          await first;
        }
        return value;
      },
    };
    const b = await openLabStore({ storageKey: 'test', storage: slow });
    expect(b.store.getState().trials[0]?.state).toEqual({ n: 7 });
    await b.close();
    expect(backing.get(P + trialRecord('w1'))).toMatchObject({ state: { n: 7 } });
  });
});

describe('records stored without their meta', () => {
  it('opens the trial a first write left without meta, and writes the meta', async () => {
    const backing = new Map<string, unknown>();
    backing.set(P + trialRecord('w1'), { ...trial('w1', { state: { n: 4 } }), order: 0 });
    const opened = await open(backing, { initialMode: 'dark' });
    expect(ids(opened)).toEqual(['w1']);
    expect(opened.store.getState().trials[0]?.state).toEqual({ n: 4 });
    await opened.close();
    expect(backing.get(P + META_RECORD)).toEqual({
      version: CURRENT_DOCUMENT_VERSION,
      mode: 'dark',
    });
  });

  it('writes no meta for a lab holding only persisted values', async () => {
    const backing = new Map<string, unknown>();
    backing.set(`${P}value:lab:tab`, 'color');
    const opened = await open(backing);
    expect(ids(opened)).toEqual([]);
    await opened.close();
    expect(backing.has(P + META_RECORD)).toBe(false);
  });
});

describe('records stored by an older labkit', () => {
  it('writes them back at the current version once opened', async () => {
    const backing = new Map<string, unknown>();
    backing.set(P + trialRecord('w1'), { ...trial('w1'), order: 3 });
    backing.set(P + META_RECORD, { version: 4, mode: 'light' });
    const opened = await open(backing);
    expect(ids(opened)).toEqual(['w1']);
    await opened.close();
    expect(backing.get(P + META_RECORD)).toEqual({
      version: CURRENT_DOCUMENT_VERSION,
      mode: 'light',
    });
    expect(backing.get(P + trialRecord('w1'))).toMatchObject({ order: 3 });
  });
});

describe('closing while a late read folds the old storage', () => {
  it('resolves only once the fold has finished writing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w1')], mode: 'auto' });
    const memory = createMemoryAdapter(backing);
    let release = (): void => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const storage: StorageAdapter = {
      ...memory,
      list: vi.fn(memory.list).mockImplementationOnce(async () => {
        throw new Error('storage is away');
      }),
      get: async (key) => {
        if (key === labDocumentKey('test')) await held;
        return memory.get(key);
      },
    };
    const opened = await openLabStore({ storageKey: 'test', storage });
    void opened.records.read();
    await new Promise((r) => setTimeout(r, 0));
    let done = false;
    const closing = opened.close().then(() => {
      done = true;
    });
    await new Promise((r) => setTimeout(r, 10));
    expect(done).toBe(false);
    release();
    await closing;
    expect(backing.has(P + META_RECORD)).toBe(true);
    const after = new Map(backing);
    await new Promise((r) => setTimeout(r, 10));
    expect(backing).toEqual(after);
  });
});

describe('records stored without their meta, beside an old key they share', () => {
  it('opens the trial a first write left without meta when its layout sits at the old layout key', async () => {
    const backing = new Map<string, unknown>();
    backing.set(P + trialRecord('w1'), { ...trial('w1', { state: { n: 4 } }), order: 0 });
    backing.set(labStorageKey('test', 'layout'), { tiles: 1 });
    expect(labStorageKey('test', 'layout')).toBe(`${P}layout`);
    const opened = await open(backing);
    expect(ids(opened)).toEqual(['w1']);
    expect(opened.store.getState().layout).toEqual({ tiles: 1 });
    await opened.close();
    expect(backing.get(P + META_RECORD)).toMatchObject({ version: CURRENT_DOCUMENT_VERSION });
  });

  it('still folds the old buckets, taking the layout from the shared key, when another one is there', async () => {
    const backing = new Map<string, unknown>();
    backing.set(labStorageKey('test', 'workspaces'), JSON.stringify([trial('old')]));
    backing.set(labStorageKey('test', 'layout'), JSON.stringify({ tiles: 2 }));
    const opened = await open(backing);
    expect(ids(opened)).toEqual(['old']);
    expect(opened.store.getState().layout).toEqual({ tiles: 2 });
    await opened.close();
  });
});

describe('quarantining an old document beside records a fold left without meta', () => {
  it('opens those records, writes their meta, and opens them again the same way', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    backing.set(P + trialRecord('w1'), { ...trial('w1'), order: 0 });
    backing.set(labDocumentKey('test'), '{{{not json');
    const first = await open(backing);
    expect(ids(first)).toEqual(['w1']);
    await first.close();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('quarantined it'), undefined);
    expect(backing.has(labDocumentKey('test'))).toBe(false);
    expect(backing.get(P + META_RECORD)).toMatchObject({ version: CURRENT_DOCUMENT_VERSION });
    const again = await open(backing);
    expect(ids(again)).toEqual(['w1']);
    await again.close();
  });
});

describe('folding old storage — two opens at once, under Web Locks', () => {
  /** An exclusive lock manager: each request on a name runs once the one before it has settled. */
  function stubLocks() {
    const tails = new Map<string, Promise<unknown>>();
    const request = vi.fn((name: string, ...rest: unknown[]) => {
      const run = rest[rest.length - 1] as () => unknown;
      const ran = (tails.get(name) ?? Promise.resolve()).then(() => run());
      tails.set(
        name,
        ran.catch(() => {}),
      );
      return ran;
    });
    Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
    return request;
  }

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'locks');
  });

  it('folds once: the second open waits, then takes what the first wrote', async () => {
    const request = stubLocks();
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w1', { state: { n: 1 } })], mode: 'auto' });
    const memory = createMemoryAdapter(backing);
    // What each open read of the old document, before the first one's fold deleted it.
    const found = { a: 0, b: 0 };
    const counting = (tab: 'a' | 'b'): StorageAdapter => ({
      ...memory,
      get: async (key) => {
        const value = await memory.get(key);
        if (key === labDocumentKey('test') && value !== undefined) found[tab] += 1;
        return value;
      },
    });
    const [a, b] = await Promise.all([
      openLabStore({ storageKey: 'test', storage: counting('a') }),
      openLabStore({ storageKey: 'test', storage: counting('b') }),
    ]);
    expect(request).toHaveBeenCalledWith(
      `labkit:fold:${P}`,
      { mode: 'exclusive' },
      expect.any(Function),
    );
    expect(found.a + found.b).toBe(1);
    expect(ids(a)).toEqual(['w1']);
    expect(ids(b)).toEqual(['w1']);
    a.store.getState().updateTrialState('w1', { n: 7 });
    await a.close();
    await b.close();
    expect(backing.get(P + trialRecord('w1'))).toMatchObject({ state: { n: 7 } });
  });
});

it.each(['theme', 'saves'] as const)(
  'gives an aliased layout to the legacy lab identified by its %s bucket',
  async (bucket) => {
    const backing = new Map<string, unknown>([
      [labStorageKey('a%3Ab', 'layout'), { w: { h: 3 } }],
      [labStorageKey('a%3Ab', bucket), bucket === 'theme' ? 'dark' : []],
    ]);
    const storage = createMemoryAdapter(backing);
    const opened = await openLabStore({ storageKey: 'a:b', storage });
    expect(opened.store.getState().layout).toEqual({});
    await opened.close();
    const neighbor = await openLabStore({ storageKey: 'a%3Ab', storage });
    expect(neighbor.store.getState().layout).toEqual({ w: { h: 3 } });
    await neighbor.close();
  },
);

it('keeps current records with legacy bucket names during a neighboring fold', async () => {
  const backing = new Map<string, unknown>([
    ['lk:a:trial:layout', trial('layout')],
    [
      labDocumentKey('a:trial'),
      { version: 3, trials: [trial('w')], saves: [], layout: {}, mode: 'auto' },
    ],
  ]);
  const opened = await openLabStore({ storageKey: 'a', storage: createMemoryAdapter(backing) });
  expect(ids(opened)).toEqual(['layout']);
  await opened.close();
  expect(backing.get('lk:a:trial:layout')).toMatchObject({ id: 'layout' });
});

it('parses a legacy layout stored alone as JSON', async () => {
  const backing = new Map<string, unknown>([[labStorageKey('test', 'layout'), '{"w":{"h":3}}']]);
  const opened = await open(backing);
  expect(opened.store.getState().layout).toEqual({ w: { h: 3 } });
  await opened.close();
});

it('keeps another opener behind a fold until the adapter confirms it', async () => {
  const backing = new Map<string, unknown>();
  storeV3(backing, { trials: [trial('w1')], mode: 'auto' });
  const memory = createMemoryAdapter(backing);
  let unblock = () => {};
  let entered = () => {};
  const paused = new Promise<void>((resolve) => {
    unblock = resolve;
  });
  const writing = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const storage: StorageAdapter = {
    ...memory,
    set: async (key, value) => {
      if (key === P + trialRecord('w1')) {
        entered();
        await paused;
      }
      await memory.set(key, value);
    },
  };
  const first = openLabStore({ storage, storageKey: 'test' });
  await writing;
  let secondOpened = false;
  const second = openLabStore({ storage, storageKey: 'test' }).then((lab) => {
    secondOpened = true;
    return lab;
  });
  try {
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(secondOpened).toBe(false);
  } finally {
    unblock();
    await (await first).close();
    await (await second).close();
  }
});

it.each(['local fold', 'fold elsewhere'] as const)(
  'isolates cached state from a consuming decoder after a %s',
  async (path) => {
    const backing = new Map<string, unknown>();
    storeV3(backing, { trials: [trial('w', { state: [1, 2] })], mode: 'auto' });
    const memory = createMemoryAdapter(backing);
    let folded = false;
    const storage: StorageAdapter =
      path === 'local fold'
        ? memory
        : {
            ...memory,
            subscribe: undefined,
            get: async (key) => {
              const value = await memory.get(key);
              if (!folded && key === labDocumentKey('test')) {
                folded = true;
                const other = await open(backing);
                await other.close();
              }
              return value;
            },
          };
    const instruments = [
      {
        name: 'T',
        initialState: () => [],
        render: () => null,
        deserialize: (data: unknown) => (data as number[]).splice(0),
      },
    ];
    const first = await openLabStore({ storageKey: 'test', storage, instruments });
    const second = await openLabStore({ storageKey: 'test', storage, instruments });
    expect(first.store.getState().trials[0]?.state).toEqual([1, 2]);
    expect(second.store.getState().trials[0]?.state).toEqual([1, 2]);
    await second.close();
    await first.close();
  },
);
