import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cloneEqual, cloneEqualNow } from './cloneEqual';
import { StorageAbsentError } from './absent';
import { createMemoryAdapter } from './memory';
import { createRecordCache, openRecords } from './records';
import { createRemote } from './remote';

// A first wait above the most: the first try waits the most, not the first wait, and the waits never shrink.
const RETRY = { retryMs: 60_000, retryMaxMs: 30_000 };

describe('the first retry wait, with retryMs above retryMaxMs', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('caps a failed first read', async () => {
    const memory = createMemoryAdapter(new Map());
    const list = vi.fn().mockRejectedValue(new Error('offline'));
    const cache = await openRecords({ storage: { ...memory, list }, prefix: 'p:', ...RETRY });
    expect(list).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(list).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(list).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(list).toHaveBeenCalledTimes(3);
    await cache.close();
  });

  it('caps a rejected write', async () => {
    const memory = createMemoryAdapter(new Map());
    const set = vi.fn().mockRejectedValue(new Error('full'));
    const cache = createRecordCache({ storage: { ...memory, set }, prefix: 'p:', debounceMs: 0, maxWaitMs: 0, ...RETRY });
    cache.set('a', 1);
    await vi.advanceTimersByTimeAsync(0);
    expect(set).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(set).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(set).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(set).toHaveBeenCalledTimes(3);
    cache.stopWriting();
  });

  it('caps a failed read-back', async () => {
    const read = vi.fn().mockRejectedValue(new Error('offline'));
    let owned = true;
    const remote = createRemote({
      prefix: 'p:',
      values: new Map([['x', 'A']]),
      owns: () => owned,
      queued: () => false,
      live: () => true,
      read,
      same: cloneEqual,
      sameNow: cloneEqualNow,
      ...RETRY,
      applied: () => {},
      overruled: () => {},
    });
    remote.apply([['p:x', 'B']]);
    owned = false;
    remote.settled('x');
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(29_999);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(read).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(read).toHaveBeenCalledTimes(3);
    remote.stop();
  });
});

describe('the warning for a rejected write', () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.useFakeTimers();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** A cache whose every write rejects once `answer` is called with false, landing when it is called with true. */
  const refusing = (retryMs: number | false = 1000) => {
    const memory = createMemoryAdapter(new Map());
    const answers: ((landed: boolean) => void)[] = [];
    const set = vi.fn(
      () => new Promise<void>((resolve, reject) => answers.push((ok) => (ok ? resolve() : reject(new Error('full'))))),
    );
    const cache = createRecordCache({ storage: { ...memory, set }, prefix: 'p:', debounceMs: 0, maxWaitMs: 0, retryMs });
    return { cache, answers };
  };
  const said = (): string => String(warn.mock.calls[0]?.[0]);

  it('says it is trying again where a retry is due', async () => {
    const { cache, answers } = refusing();
    cache.set('a', 1);
    await vi.advanceTimersByTimeAsync(0);
    answers[0]!(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(said()).toContain('trying again');
    cache.stopWriting();
  });

  it('says the write waits for the next flush with retryMs: false', async () => {
    const { cache, answers } = refusing(false);
    cache.set('a', 1);
    await vi.advanceTimersByTimeAsync(0);
    answers[0]!(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(said()).toContain('stays queued for the next flush');
    cache.stopWriting();
  });

  it('says the write will not be sent again once the cache is closing or has stopped writing', async () => {
    const closing = refusing();
    closing.cache.set('a', 1);
    await vi.advanceTimersByTimeAsync(0);
    const closed = closing.cache.close();
    closing.answers[0]!(false);
    expect(await closed).toBe(false);
    expect(said()).toContain('will not be sent again');
    warn.mockClear();
    const stopping = refusing();
    stopping.cache.set('a', 1);
    await vi.advanceTimersByTimeAsync(0);
    stopping.cache.stopWriting();
    stopping.answers[0]!(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(said()).toContain('will not be sent again');
  });
});

describe('a batch holding a write whose storage is absent and one that failed for now', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const open = () => {
    const set = vi.fn(async (key: string, _value: unknown): Promise<void> => {
      throw key === 'p:view' ? new StorageAbsentError('no view store') : new Error('offline');
    });
    const cache = createRecordCache({ storage: { ...createMemoryAdapter(), set }, prefix: 'p:' });
    cache.set('doc', 1);
    cache.set('view', 1);
    const sends = (): string[] => set.mock.calls.splice(0).map(([key]) => key).sort();
    return { cache, set, sends };
  };

  it('retries only the one that failed, until it lands, and sends both at a flush', async () => {
    const { cache, set, sends } = open();
    expect(await cache.flush()).toBe(false);
    expect(sends()).toEqual(['p:doc', 'p:view']);
    await vi.advanceTimersByTimeAsync(3000);
    expect(sends()).toEqual(['p:doc', 'p:doc']);
    expect(await cache.flush()).toBe(false);
    expect(sends()).toEqual(['p:doc', 'p:view']);
    set.mockImplementation(async () => {});
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sends()).toEqual(['p:doc']);
    expect([cache.pending('doc'), cache.pending('view')]).toEqual([false, true]);
    expect(vi.getTimerCount()).toBe(0);
    expect(await cache.flush()).toBe(true);
    expect(sends()).toEqual(['p:view']);
    await cache.close();
  });

  it('sends the absent one again with the next edit', async () => {
    const { cache, sends } = open();
    await cache.flush();
    sends();
    await vi.advanceTimersByTimeAsync(900);
    // The retry comes due inside this edit's debounce.
    cache.set('other', 1);
    await vi.advanceTimersByTimeAsync(300);
    expect(sends()).toContain('p:view');
    cache.stopWriting();
  });

  it('retries a newer write to the absent record once that fails for now', async () => {
    const { cache, set, sends } = open();
    await cache.flush();
    set.mockImplementation(async () => { throw new Error('offline'); });
    cache.set('view', 2);
    await vi.advanceTimersByTimeAsync(300);
    sends();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(sends()).toContain('p:view');
    cache.stopWriting();
  });
});
