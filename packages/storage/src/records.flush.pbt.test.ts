/**
 * Property test of what `flush` and `close` answer, over storage whose every write waits until the test lets it land
 * or fail: sets, flushes, page leaves, and a close, in any order. An answer is true exactly when a write as new as
 * each one covered has landed, is never false while one of them is still being sent, and always comes.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as fc from 'fast-check';
import { createMemoryAdapter } from './memory';
import { runs, tally, timeoutFor } from './pbt.fixture';
import { createRecordCache } from './records';
import type { StorageAdapter } from './types';

const RUNS = 300;
const NAMES = ['a', 'b', 'c'] as const;

type Step =
  | { kind: 'set'; name: string }
  | { kind: 'flush' | 'leave' | 'close' }
  | { kind: 'answer'; at: number; ok: boolean }
  | { kind: 'advance'; ms: number };

const step: fc.Arbitrary<Step> = fc.oneof(
  { weight: 5, arbitrary: fc.record({ kind: fc.constant('set' as const), name: fc.constantFrom(...NAMES) }) },
  { weight: 4, arbitrary: fc.constant<Step>({ kind: 'flush' }) },
  { weight: 2, arbitrary: fc.constant<Step>({ kind: 'leave' }) },
  { weight: 1, arbitrary: fc.constant<Step>({ kind: 'close' }) },
  { weight: 6, arbitrary: fc.record({ kind: fc.constant('answer' as const), at: fc.nat(5), ok: fc.boolean() }) },
  { weight: 2, arbitrary: fc.record({ kind: fc.constant('advance' as const), ms: fc.constantFrom(5, 20, 100) }) },
);

interface Asked {
  wanted: Map<string, number>;
  failedBefore: number;
  answered?: boolean;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('answers by whether what it covered landed, once nothing covering it is on its way', async () => {
  const t = tally();
  await fc.assert(fc.property(fc.array(step, { minLength: 1, maxLength: 40 }), fc.constantFrom(20, false as const), async (steps, retryMs) => {
    const sent: { name: string; tag: number; answer(ok: boolean): void }[] = [];
    const landed = new Map<string, number>();
    const latest = new Map<string, number>();
    const storage: StorageAdapter = {
      ...createMemoryAdapter(),
      set: (key, value) => new Promise((resolve, reject) => {
        sent.push({ name: key, tag: value as number, answer: (ok) => (ok ? resolve() : reject(new Error('no'))) });
      }),
    };
    const cache = createRecordCache({ storage, prefix: '', debounceMs: 10, maxWaitMs: 30, retryMs, retryMaxMs: 80 });
    const asked: Asked[] = [];
    const wrong: string[] = [];
    const whileClosing: Asked[] = [];
    let failures = 0;
    /** The records whose writes were still out when the last answer came. */
    let out = new Set<string>();
    let tag = 0;
    let closed: Asked | undefined;

    const unlanded = (wanted: Map<string, number>) =>
      [...wanted].filter(([name, at]) => (landed.get(name) ?? 0) < at).map(([name]) => name);
    const ask = (what: 'flush' | 'close'): Asked => {
      const a: Asked = { wanted: new Map([...latest].filter(([name]) => cache.pending(name))), failedBefore: failures };
      asked.push(a);
      void cache[what]().then((ok) => {
        a.answered = ok;
        const missing = unlanded(a.wanted);
        t.count(`${what}:${ok}`);
        if (ok !== (missing.length === 0)) wrong.push(`${what} said ${ok} with ${missing} unlanded`);
        if (ok) return;
        if (missing.some((name) => out.has(name))) wrong.push(`${what} did not wait for ${missing}`);
        if (failures === a.failedBefore && !closed) wrong.push(`${what} said false with nothing rejected`);
        if (closed && closed.answered === undefined) whileClosing.push(a);
      });
      return a;
    };
    const answer = async (at: number, ok: boolean): Promise<void> => {
      const [write] = sent.splice(at, 1);
      if (!write) return;
      if (ok) landed.set(write.name, Math.max(write.tag, landed.get(write.name) ?? 0));
      else failures++;
      out = new Set(sent.map((w) => w.name));
      write.answer(ok);
      await vi.advanceTimersByTimeAsync(0);
    };

    for (const s of steps) {
      if (s.kind === 'set' && !closed) {
        latest.set(s.name, ++tag);
        cache.set(s.name, tag);
      } else if (s.kind === 'flush') ask('flush');
      else if (s.kind === 'leave') window.dispatchEvent(new Event('pagehide'));
      else if (s.kind === 'close') closed ??= ask('close');
      else if (s.kind === 'answer') await answer(sent.length > 0 ? s.at % sent.length : 0, s.ok);
      else if (s.kind === 'advance') await vi.advanceTimersByTimeAsync(s.ms);
    }
    closed ??= ask('close');
    await vi.advanceTimersByTimeAsync(0);
    for (let round = 0; round < 50 && sent.length > 0; round++) await answer(0, true);
    expect(asked.every((a) => a.answered !== undefined)).toBe(true);
    expect(wrong).toEqual([]);
    // The closing batch landed nothing that would have made one of these true.
    for (const a of whileClosing) expect(unlanded(a.wanted)).not.toEqual([]);
    for (const [name] of latest) expect(cache.pending(name)).toBe((landed.get(name) ?? 0) < latest.get(name)!);
  }), runs(RUNS));
  for (const k of ['flush:true', 'flush:false', 'close:true']) t.atLeast(k, RUNS / 20);
  t.atLeast('close:false', RUNS / 60);
}, timeoutFor(RUNS, 40));
