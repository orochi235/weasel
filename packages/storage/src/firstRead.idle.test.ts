import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from './memory';
import { openRecords, openRecordsSync, type OwnedRecordCache } from './records';
import type { StorageChange } from './types';

/** The timers waiting, as Node has them: each keeps the process running unless it is let go of. */
interface Timer { ms: number; isHeld: boolean; run(): void; unref(): void }
let timers = new Set<Timer>();
const waiting = (): { ms: number; isHeld: boolean }[] => [...timers].map(({ ms, isHeld }) => ({ ms, isHeld }));
/** Runs what the only timer waits for. */
const elapse = async (): Promise<void> => {
  const [timer] = timers;
  timers.delete(timer!);
  timer!.run();
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

let cache: OwnedRecordCache;
beforeEach(() => {
  timers = new Set();
  vi.spyOn(Date, 'now').mockReturnValue(1000);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('setTimeout', (run: () => void, ms: number) => {
    const timer: Timer = { ms, run, isHeld: true, unref: () => { timer.isHeld = false; } };
    timers.add(timer);
    return timer;
  });
  vi.stubGlobal('clearTimeout', (timer: Timer) => timers.delete(timer));
});
afterEach(async () => {
  await cache.close();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const away = () => {
  const memory = createMemoryAdapter(new Map([['p.a', 1]]));
  const state = { isAway: true };
  const listSync = (prefix: string): [string, unknown][] => {
    if (state.isAway) throw new Error('away');
    return memory.listSync(prefix);
  };
  return { state, storage: { ...memory, listSync, list: async (prefix: string) => listSync(prefix) } };
};

it('a failed first read is tried again without keeping a process alive for it', async () => {
  cache = openRecordsSync({ storage: away().storage, prefix: 'p.' });
  expect(waiting()).toEqual([{ ms: 1000, isHeld: false }]);
  await elapse();
  expect(waiting()).toEqual([{ ms: 2000, isHeld: false }]);
});

it('a write that waits for it does, from when it is made, and the try comes no later', async () => {
  const { state, storage } = away();
  cache = openRecordsSync({ storage, prefix: 'p.' });
  vi.mocked(Date.now).mockReturnValue(1400);
  cache.set('b', 2);
  expect(waiting()).toEqual([{ ms: 600, isHeld: true }]);
  await elapse();
  expect(waiting()).toEqual([{ ms: 2000, isHeld: true }]);
  state.isAway = false;
  await elapse();
  expect(cache.entries()).toEqual([['b', 2], ['a', 1]]);
});

it('so does a caller waiting for the records, but for one that says it is idle', async () => {
  const { state, storage } = away();
  cache = await openRecords({ storage, prefix: 'p.' });
  const idle = vi.fn();
  void cache.whenRead({ isIdle: true }).then(idle);
  expect(waiting()).toEqual([{ ms: 1000, isHeld: false }]);
  const read = cache.whenRead();
  expect(waiting()).toEqual([{ ms: 1000, isHeld: true }]);
  state.isAway = false;
  await elapse();
  await read;
  expect([idle.mock.calls.length, waiting()]).toEqual([1, []]);
});

it('a record that could not be read back is tried again without keeping one alive', async () => {
  const memory = createMemoryAdapter();
  let tell: (changes: StorageChange[]) => void = () => {};
  let isAway = false;
  const get = async (key: string): Promise<unknown> => {
    if (isAway) throw new Error('away');
    return memory.get(key);
  };
  cache = openRecordsSync({ storage: { ...memory, get, subscribe: (_, on) => { tell = on; return () => {}; } }, prefix: '' });
  cache.set('a', 1);
  await cache.flush();
  isAway = true;
  const before = timers.size;
  tell([['a', 2]]);
  for (let i = 0; i < 10; i++) await Promise.resolve();
  expect(waiting().slice(before)).toEqual([{ ms: 1000, isHeld: false }]);
});

it('storage that tells of changes in order is taken at its word, with nothing read back', async () => {
  const memory = createMemoryAdapter();
  let tell: (changes: StorageChange[]) => void = () => {};
  const get = vi.fn(memory.get);
  cache = openRecordsSync({ storage: { ...memory, get, tellsInOrder: true, subscribe: (_, on) => { tell = on; return () => {}; } }, prefix: '' });
  cache.set('a', 1);
  await cache.flush();
  tell([['a', 2]]);
  expect([cache.get('a'), get.mock.calls.length]).toEqual([2, 0]);
});

it('records seeded with an origin are told of', () => {
  cache = openRecordsSync({ storage: createMemoryAdapter(), prefix: '' });
  const heard = vi.fn();
  cache.subscribe(heard);
  cache.seed([['a', 1]]);
  expect(heard).not.toHaveBeenCalled();
  cache.seed([['a', 2], ['b', undefined]], 'remote');
  cache.seed([], 'remote');
  expect(heard.mock.calls).toEqual([[[{ name: 'a', value: 2, origin: 'remote' }, { name: 'b', value: undefined, origin: 'remote' }]], [[]]]);
});

it('what is remembered of a write that landed keeps none alive either', async () => {
  cache = openRecordsSync({ storage: createMemoryAdapter(), prefix: '' });
  cache.set('a', 1);
  await cache.flush();
  expect(waiting()).toEqual([{ ms: 30_000, isHeld: false }]);
});
