import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openRecords, type RecordChange } from './records';
import { cloneEqual, cloneEqualNow } from './cloneEqual';
import { StorageAbsentError } from './absent';
import { createRemote, type RemoteOptions } from './remote';

/** A remote over `values` whose record `x` is contested: another writer set it while a write of ours was on its way. */
function contestedRemote(values: Map<string, unknown>, read: RemoteOptions['read'], retryMs: RemoteOptions['retryMs'] = 1000) {
  let owned = true;
  const applied: RecordChange[][] = [];
  const remote = createRemote({
    prefix: 'p:',
    values,
    owns: () => owned,
    queued: () => false,
    live: () => true,
    read,
    same: cloneEqual,
    sameNow: cloneEqualNow,
    retryMs,
    retryMaxMs: 30_000,
    applied: (c) => applied.push(c),
    overruled: () => {},
  });
  remote.apply([['p:x', 'B']]);
  owned = false;
  return { remote, applied };
}

describe('reconciling a contested record', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('clears a failed read after an unchanged read-back', async () => {
    const read = vi.fn<RemoteOptions['read']>().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('A');
    const { remote } = contestedRemote(new Map([['x', 'A']]), read);
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(0);
    expect(remote.tracked()).toBeGreaterThan(0);
    remote.apply([['p:x', 'A']]);
    await vi.advanceTimersByTimeAsync(0);
    expect(remote.tracked()).toBe(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('holds nothing for a failed read it will not retry, and takes the next change heard', async () => {
    const read = vi.fn<RemoteOptions['read']>().mockRejectedValue(new Error('offline'));
    const values = new Map<string, unknown>([['x', 'A']]);
    const { remote } = contestedRemote(values, read, false);
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(0);
    expect(remote.tracked()).toBe(0);
    read.mockResolvedValue('B');
    remote.apply([['p:x', 'B']]);
    await vi.advanceTimersByTimeAsync(0);
    expect(values.get('x')).toBe('B');
    expect(read).toHaveBeenCalledTimes(2);
    expect(remote.tracked()).toBe(0);
  });

  it('leaves no timer once storage is absent, and takes the next change heard', async () => {
    const read = vi.fn<RemoteOptions['read']>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockRejectedValue(new StorageAbsentError('gone'));
    const values = new Map<string, unknown>([['x', 'A']]);
    const { remote } = contestedRemote(values, read);
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read).toHaveBeenCalledTimes(2);
    expect(remote.tracked()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    read.mockResolvedValue('B');
    remote.apply([['p:x', 'B']]);
    await vi.advanceTimersByTimeAsync(0);
    expect(values.get('x')).toBe('B');
  });

  it('drops a read that began before a heard delete of a record the cache no longer holds', async () => {
    const finish: ((v: unknown) => void)[] = [];
    const values = new Map<string, unknown>();
    const { remote } = contestedRemote(values, () => new Promise((r) => finish.push(r)));
    remote.settled('x');
    remote.apply([['p:x', undefined]]);
    // The delete, heard after our write landed, is read back too; that read sees it.
    finish[1]!(undefined);
    finish[0]!('B');
    await vi.advanceTimersByTimeAsync(0);
    expect(values.has('x')).toBe(false);
  });

  it('reads storage back for a change heard after our write landed, rather than taking it', async () => {
    const values = new Map<string, unknown>([['x', 'A']]);
    const { remote, applied } = contestedRemote(values, async () => 'A');
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(0);
    remote.apply([['p:x', 'stale']]);
    await vi.advanceTimersByTimeAsync(0);
    expect(values.get('x')).toBe('A');
    expect(applied).toEqual([]);
  });

  it('takes a change heard once retryMaxMs has passed since our last write to the record landed', async () => {
    const read = vi.fn(async () => 'A');
    const values = new Map<string, unknown>([['x', 'A']]);
    const { remote, applied } = contestedRemote(values, read);
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(29_999);
    remote.apply([['p:x', 'B']]);
    await vi.advanceTimersByTimeAsync(0);
    expect(values.get('x')).toBe('A');
    const reads = read.mock.calls.length;
    await vi.advanceTimersByTimeAsync(30_000);
    remote.apply([['p:x', 'C']]);
    expect(read).toHaveBeenCalledTimes(reads);
    expect(values.get('x')).toBe('C');
    expect(applied).toEqual([[{ name: 'x', value: 'C', origin: 'remote' }]]);
  });

  it('reads again on a backoff when the read fails', async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error('closed')).mockResolvedValue('B');
    const values = new Map<string, unknown>([['x', 'A']]);
    const { remote } = contestedRemote(values, read);
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(0);
    expect(values.get('x')).toBe('A');
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).toHaveBeenCalledTimes(2);
    expect(values.get('x')).toBe('B');
  });

  it('reports no change when storage reads back a copy of a Map, Set, Date or typed array the cache holds', async () => {
    const held = {
      m: new Map<unknown, unknown>([[{ k: 1 }, new Set([1, 2])]]),
      d: new Date(5),
      b: new Uint8Array([1, 2, 3]),
    };
    const values = new Map<string, unknown>([['x', held]]);
    const { remote, applied } = contestedRemote(values, async () => structuredClone(held));
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(0);
    expect(applied).toEqual([]);
    expect(values.get('x')).toBe(held);
  });

  it('takes a read-back Map whose entries differ', async () => {
    const values = new Map<string, unknown>([['x', new Map([['a', 1]])]]);
    const { remote, applied } = contestedRemote(values, async () => new Map([['a', 2]]));
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(0);
    expect(applied).toHaveLength(1);
  });
});

describe('another writer creating and deleting many records', () => {
  it('leaves no state behind for names with nothing to read back', async () => {
    const remote = createRemote({
      prefix: 'p:',
      values: new Map(),
      owns: () => false,
      queued: () => false,
      live: () => true,
      read: async () => undefined,
      same: cloneEqual,
      sameNow: cloneEqualNow,
      retryMs: 1000,
      retryMaxMs: 30_000,
      applied: () => {},
      overruled: () => {},
    });
    for (let i = 0; i < 100; i++) {
      remote.apply([[`p:n${i}`, i]]);
      remote.apply([[`p:n${i}`, undefined]]);
    }
    expect(remote.tracked()).toBe(0);
  });

  it('forgets a contested name once it is read back', async () => {
    const { remote } = contestedRemote(new Map(), async () => 'B');
    remote.settled('x');
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(remote.tracked()).toBe(0);
  });
});

/** A remote over `values` that owns no write, with `x` already written once, so a change heard to it is read back. */
function writtenRemote(values: Map<string, unknown>, read: RemoteOptions['read'], more: Partial<RemoteOptions> = {}) {
  const applied: RecordChange[][] = [];
  const remote = createRemote({
    prefix: 'p:',
    values,
    owns: () => false,
    queued: () => false,
    live: () => true,
    read,
    same: cloneEqual,
    sameNow: cloneEqualNow,
    retryMs: 1000,
    retryMaxMs: 30_000,
    applied: (c) => applied.push(c),
    overruled: () => {},
    ...more,
  });
  remote.settled('x');
  return { remote, applied };
}

describe('an overruled listener that writes to another record of the batch', () => {
  it.each([
    ['sets', 'local'],
    ['deletes', undefined],
  ])('is not followed by the older remote value of a record it %s', async (_, edit) => {
    const memory = new Map<string, unknown>();
    let tell = (_changes: [string, unknown][]): void => {};
    const cache = await openRecords({
      prefix: 'p:',
      storage: {
        get: async (key) => memory.get(key),
        list: async () => [...memory],
        set: async (key, value) => void memory.set(key, value),
        delete: async (key) => void memory.delete(key),
        subscribe: (_prefix, on) => {
          tell = on;
          return () => {};
        },
      },
    });
    const heard: unknown[] = [];
    cache.set('x', 'ours');
    cache.subscribe((changes) => heard.push(...changes.map((c) => [c.name, c.value, c.origin])));
    cache.onOverruled(() => cache.set('y', edit));
    tell([['p:y', 'theirs'], ['p:x', 'theirs'], ['p:z', 'theirs']]);
    expect(cache.get('y')).toBe(edit);
    expect(heard).toEqual([
      ['y', edit, 'local'],
      ['z', 'theirs', 'remote'],
    ]);
    await cache.close();
  });
});

describe('a read-back overtaken by a later one', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('does not read again when it fails after the later one landed', async () => {
    const answers: { resolve(v: unknown): void; reject(e: unknown): void }[] = [];
    const read = vi.fn(() => new Promise((resolve, reject) => answers.push({ resolve, reject })));
    const values = new Map<string, unknown>([['x', 'A']]);
    const { remote } = writtenRemote(values, read, { retryMs: false });
    remote.apply([['p:x', 'B']]);
    remote.apply([['p:x', 'C']]);
    answers[1]!.resolve('C');
    await vi.advanceTimersByTimeAsync(0);
    answers[0]!.reject(new Error('gone'));
    await vi.advanceTimersByTimeAsync(0);
    expect(values.get('x')).toBe('C');
    expect(remote.tracked()).toBe(0);
  });
});

describe('stopping a remote', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('cancels a failed read-back waiting to try again', async () => {
    const read = vi.fn().mockRejectedValue(new Error('closed'));
    const { remote } = writtenRemote(new Map([['x', 'A']]), read);
    remote.apply([['p:x', 'B']]);
    await vi.advanceTimersByTimeAsync(0);
    // One to read again, and one to forget the written name.
    expect(vi.getTimerCount()).toBe(2);
    remote.stop();
    expect(vi.getTimerCount()).toBe(0);
    expect(remote.tracked()).toBe(0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe('the window a written name is read back in', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is at most 30 s, though retryMaxMs is Infinity', async () => {
    const read = vi.fn(async () => 'A');
    const values = new Map<string, unknown>([['x', 'A']]);
    const { remote, applied } = writtenRemote(values, read, { retryMaxMs: Infinity });
    await vi.advanceTimersByTimeAsync(30_000);
    remote.apply([['p:x', 'B']]);
    expect(read).not.toHaveBeenCalled();
    expect(values.get('x')).toBe('B');
    expect(applied).toEqual([[{ name: 'x', value: 'B', origin: 'remote' }]]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
