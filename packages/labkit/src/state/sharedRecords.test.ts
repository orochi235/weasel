import { createMemoryAdapter, type RecordChange, type StorageAdapter } from '@weasel-js/storage';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { labPrefix, trialRecord } from './labRecords';
import { holdRecords } from './labStorage';
import { openLabStore } from './openLabStore';

const VIEW = { zoom: 1, pan: { x: 0, y: 0 } };
const trial = (id: string) => ({ id, instrumentName: 'T', config: {}, state: {}, view: VIEW });
const tick = () => new Promise((r) => setTimeout(r, 0));

/** Storage whose first `failures` lists throw. */
function away(failures: number, backing = new Map<string, unknown>()): StorageAdapter {
  const memory = createMemoryAdapter(backing);
  let left = failures;
  return {
    ...memory,
    list: async (prefix) => {
      if (left-- > 0) throw new Error('storage is away');
      return memory.list(prefix);
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('two holders of one cache', () => {
  it("hear their own writes as local and each other's as remote, as copies", async () => {
    const storage = createMemoryAdapter();
    const a = await holdRecords(storage, 'p:');
    const b = await holdRecords(storage, 'p:');
    const heardA: RecordChange[] = [];
    const heardB: RecordChange[] = [];
    a.subscribe((changes) => heardA.push(...changes));
    b.subscribe((changes) => heardB.push(...changes));
    const value = { n: 1 };
    a.set('x', { n: 0 });
    a.set('x', value);
    expect(heardB).toEqual([]);
    await tick();
    expect(heardA.map((c) => c.origin)).toEqual(['local', 'local']);
    expect(heardB).toEqual([{ name: 'x', value, origin: 'remote' }]);
    expect(heardB[0]?.value).not.toBe(value);
    b.delete('x');
    await tick();
    expect(heardA.at(-1)).toEqual({ name: 'x', value: undefined, origin: 'remote' });
    await a.close();
    await b.close();
  });

  it('end alone: a closed one writes nothing, hears nothing, and says a write was refused', async () => {
    const backing = new Map<string, unknown>();
    const storage = createMemoryAdapter(backing);
    const a = await holdRecords(storage, 'p:');
    const b = await holdRecords(storage, 'p:');
    const heard = vi.fn();
    a.subscribe(heard);
    a.set('x', 1);
    heard.mockClear();
    expect(await a.close()).toBe(true);
    expect(backing.get('p:x')).toBe(1);
    expect(a.writable).toBe(false);
    a.stopWriting();
    a.set('x', 2);
    a.delete('x');
    a.seed([['y', 1]]);
    expect(await a.flush()).toBe(false);
    expect(b.writable).toBe(true);
    expect(b.entries()).toEqual([['x', 1]]);
    b.set('x', 3);
    await tick();
    expect(heard).not.toHaveBeenCalled();
    expect(await b.close()).toBe(true);
  });

  it('each learn of a late read, but for one closed before it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const storage = away(1);
    const a = await holdRecords(storage, 'p:');
    const b = await holdRecords(storage, 'p:');
    const seen: string[] = [];
    void a.whenRead().then(() => seen.push('a'));
    void b.whenRead().then(() => seen.push('b'));
    await a.close();
    expect(await b.read()).toBe(true);
    void a.whenRead().then(() => seen.push('a late'));
    await tick();
    expect(seen).toEqual(['b']);
    expect(await a.read()).toBe(false);
    await b.close();
  });
});

describe('two labs on one adapter and key', () => {
  it("edit one trial in turn, each showing the other's edit", async () => {
    const backing = new Map<string, unknown>();
    const storage = createMemoryAdapter(backing);
    const a = await openLabStore({ storageKey: 'k', storage });
    const b = await openLabStore({ storageKey: 'k', storage });
    a.store.getState().addTrial(trial('t'));
    await tick();
    b.store.getState().updateTrialState('t', { n: 1 });
    await tick();
    expect(a.store.getState().trials[0]?.state).toEqual({ n: 1 });
    a.store.getState().setTrialTitle('t', 'named');
    await tick();
    expect(b.store.getState().trials[0]).toMatchObject({ title: 'named', state: { n: 1 } });
    await a.close();
    b.store.getState().updateTrialState('t', { n: 2 });
    await b.close();
    expect(backing.get(labPrefix('k') + trialRecord('t'))).toMatchObject({
      title: 'named',
      state: { n: 2 },
    });
  });

  it('answer a change only once it is written whole', async () => {
    const storage = createMemoryAdapter();
    const a = await openLabStore({ storageKey: 'k', storage });
    const b = await openLabStore({ storageKey: 'k', storage });
    b.store.subscribe((s) => {
      for (const t of s.trials)
        if (!t.title) b.store.getState().setTrialTitle(t.id, `${t.id} seen`);
    });
    a.store.setState({ trials: [trial('x'), trial('y')] });
    await tick();
    const titles = (lab: typeof a) => lab.store.getState().trials.map((t) => t.title);
    expect(titles(b)).toEqual(['x seen', 'y seen']);
    expect(titles(a)).toEqual(['x seen', 'y seen']);
    await a.close();
    await b.close();
  });

  it('hold their own copies of a trial the second opens from what the first wrote', async () => {
    const storage = createMemoryAdapter();
    const a = await openLabStore({ storageKey: 'k', storage });
    a.store.getState().addTrial({ ...trial('t'), undo: { own: { steps: 1 } } });
    const b = await openLabStore({ storageKey: 'k', storage });
    const own = (lab: typeof a) => lab.store.getState().trials[0]?.undo?.own;
    expect(own(b)).toEqual({ steps: 1 });
    // A saved undo is restored once per object, so sharing it would restore it in one lab only.
    expect(own(b)).not.toBe(own(a));
    await a.close();
    await b.close();
  });
});

describe('a cache reopened while its last close is still sending', () => {
  it('reads the edit that close was sending', async () => {
    const memory = createMemoryAdapter();
    const slow: StorageAdapter = {
      ...memory,
      set: async (key, value) => {
        await new Promise((r) => setTimeout(r, 20));
        await memory.set(key, value);
      },
    };
    const first = await openLabStore({ storageKey: 'k', storage: slow });
    first.store.getState().addTrial(trial('t'));
    const closing = first.close();
    const second = await openLabStore({ storageKey: 'k', storage: slow });
    expect(second.store.getState().trials.map((t) => t.id)).toEqual(['t']);
    expect(await closing).toBe(true);
    expect(second.records.writable).toBe(true);
    await second.close();
  });
});

it('keeps an incoming record intact when its first subscriber consumes the value', async () => {
  const backing = new Map<string, unknown>();
  const storage = createMemoryAdapter(backing);
  const a = await holdRecords(storage, 'p:');
  const b = await holdRecords(storage, 'p:');
  const expected = [1, 2];
  a.subscribe(([change]) => Array.isArray(change?.value) && change.value.splice(0));
  const received = vi.fn();
  b.subscribe(([change]) => received(change?.value));
  await createMemoryAdapter(backing).set('p:x', expected);
  await tick();
  expect(a.get('x')).toEqual(expected);
  expect(received).toHaveBeenCalledWith(expected);
  await a.close();
  await b.close();
});

it.each(['local', 'remote'] as const)(
  'attributes writes nested in a %s notification to each writer',
  async (origin) => {
    const backing = new Map<string, unknown>();
    const storage = createMemoryAdapter(backing);
    const a = await holdRecords(storage, 'p:');
    const b = await holdRecords(storage, 'p:');
    const heardA: RecordChange[] = [];
    const heardB: RecordChange[] = [];
    a.subscribe((changes) => {
      heardA.push(...changes);
      if (changes.some(({ name }) => name === 'trigger')) {
        b.delete('missing');
        b.set('result', 1);
        a.set('result', 2);
      }
    });
    b.subscribe((changes) => heardB.push(...changes));
    if (origin === 'local') a.set('trigger', true);
    else await createMemoryAdapter(backing).set('p:trigger', true);
    await tick();
    expect(heardA.filter(({ name }) => name === 'result')).toEqual([
      { name: 'result', value: 2, origin: 'local' },
    ]);
    expect(heardB.filter(({ name }) => name === 'result')).toEqual([
      { name: 'result', value: 1, origin: 'local' },
      { name: 'result', value: 2, origin: 'remote' },
    ]);
    await a.close();
    await b.close();
  },
);
