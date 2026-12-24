import { IDBDatabase as FakeDatabase, IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pollUntil, readTrialSaved } from './e2e/trialSaved.mjs';

const want = { record: 'trial:mine', label: 'taps', n: 1 };
const saved = { config: { label: 'taps' }, state: { n: 1 } };

const store = (records: Record<string, unknown>) =>
  new Promise<void>((resolve) => {
    const open = indexedDB.open('labkit', 1);
    open.onupgradeneeded = () => {
      const created = open.result.createObjectStore('records');
      for (const [key, value] of Object.entries(records)) created.put(value, key);
    };
    open.onsuccess = () => {
      open.result.close();
      resolve();
    };
  });

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('readTrialSaved', () => {
  it('finds the trial it is asked about, and not another holding the same label and count', async () => {
    await store({ 'lk:forge:trial:other': saved });
    expect(await readTrialSaved(want)).toBe(false);
    expect(await readTrialSaved({ ...want, record: 'trial:other' })).toBe(true);
  });

  it('answers false and creates nothing where labkit has no database', async () => {
    expect(await readTrialSaved(want)).toBe(false);
    expect(await indexedDB.databases()).toEqual([]);
  });

  it('closes its connection when the read is aborted', async () => {
    await store({ 'lk:forge:trial:mine': saved });
    const close = vi.spyOn(FakeDatabase.prototype, 'close');
    const begin = FakeDatabase.prototype.transaction;
    vi.spyOn(FakeDatabase.prototype, 'transaction').mockImplementation(function (this: InstanceType<typeof FakeDatabase>, ...args) {
      const tx = begin.apply(this, args);
      queueMicrotask(() => tx.abort());
      return tx;
    });
    expect(await readTrialSaved(want)).toBe(false);
    expect(close).toHaveBeenCalledTimes(1);
  });
});

describe('pollUntil', () => {
  it('gives up at its timeout on a probe that never answers', async () => {
    expect(await pollUntil(() => new Promise(() => {}), { timeout: 20, every: 1 })).toBe(false);
  });

  it('asks again until the probe answers true', async () => {
    let asked = 0;
    expect(await pollUntil(async () => ++asked === 3, { timeout: 5000, every: 1 })).toBe(true);
  });
});
