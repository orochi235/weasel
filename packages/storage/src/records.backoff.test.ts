import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cloneEqual, cloneEqualNow } from './cloneEqual';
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
