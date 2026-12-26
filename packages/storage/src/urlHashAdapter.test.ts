import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StorageChange } from './types';
import { urlHashAdapter } from './urlHashAdapter';
import { encodeUrlHash } from './urlHash';

const fragment = (records: Record<string, unknown>): string =>
  encodeUrlHash(JSON.stringify(Object.fromEntries(Object.entries(records).map(([k, v]) => [k, JSON.stringify(v)]))));

const stops: (() => void)[] = [];
/** The events of the navigations made so far, still to be delivered, as a browser queues them. */
let queued: HashChangeEvent[] = [];

/** Longer than an event of a navigation already made can take to come. */
const allHeard = (): Promise<void> => new Promise((r) => setTimeout(r, 300));

/** Navigate as a link does: the URL changes at once, and its `hashchange` waits for {@link deliver}. */
function go(hash: string): void {
  const oldURL = window.location.href;
  window.history.pushState(null, '', `#${hash}`);
  queued.push(new HashChangeEvent('hashchange', { oldURL, newURL: window.location.href }));
}

function deliver(count = queued.length): void {
  for (const event of queued.splice(0, count)) window.dispatchEvent(event);
}

function hear(): StorageChange[] {
  const heard: StorageChange[] = [];
  stops.push(urlHashAdapter.subscribe!('', (changes) => heard.push(...changes)));
  return heard;
}

const held = async () => Object.fromEntries(await urlHashAdapter.list(''));

beforeEach(async () => {
  queued = [];
  window.history.replaceState(null, '', '#');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await urlHashAdapter.set('a', 1);
});
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.restoreAllMocks();
});

describe('an edit over an anchor, made before the navigations to it are heard', () => {
  it.each([true, false])('goes over the records of the fragment before the anchor (subscribed: %s)', async (subscribed) => {
    const heard = subscribed ? hear() : [];
    go(fragment({ a: 2, b: 2 }));
    go('section');
    await urlHashAdapter.set('c', 3);
    deliver();
    expect(await held()).toEqual({ a: 2, b: 2, c: 3 });
    expect(window.location.hash).toBe(`#${fragment({ a: 2, b: 2, c: 3 })}`);
    if (subscribed) expect(heard).toEqual([['a', 2], ['b', 2]]);
  });

  it('keeps a record it deleted deleted, and the anchor in place', async () => {
    const heard = hear();
    go(fragment({ a: 2 }));
    go('section');
    await urlHashAdapter.delete('a');
    deliver();
    expect(await held()).toEqual({});
    expect(window.location.hash).toBe('#section');
    expect(heard).toEqual([]);
  });

  it('deletes a record only the fragment still to be heard held', async () => {
    go(fragment({ a: 1, b: 2 }));
    go('section');
    await urlHashAdapter.delete('b');
    deliver();
    expect(await held()).toEqual({ a: 1 });
  });

  it('is replaced by a navigation after it', async () => {
    go(fragment({ b: 2 }));
    go('section');
    await urlHashAdapter.set('c', 3);
    go(fragment({ d: 4 }));
    go('end');
    await urlHashAdapter.set('e', 5);
    deliver();
    expect(await held()).toEqual({ d: 4, e: 5 });
  });

  it('does not reach a link opened after an anchor no event announced', async () => {
    window.history.replaceState(null, '', '#section');
    await urlHashAdapter.set('c', 3);
    go(fragment({ d: 4 }));
    deliver();
    expect(await held()).toEqual({ d: 4 });
    expect(window.location.hash).toBe(`#${fragment({ d: 4 })}`);
  });

  it('is kept when another is made between two of the events', async () => {
    go(fragment({ b: 2 }));
    go('section');
    await urlHashAdapter.set('c', 3);
    deliver(1);
    await urlHashAdapter.set('d', 4);
    deliver();
    expect(await held()).toEqual({ b: 2, c: 3, d: 4 });
  });
});

describe('an edit over an anchor, whatever the fragment it replaced or the events still to come', () => {
  it('writes the records left once an event names more than it knew of', async () => {
    go(fragment({ a: 2, b: 2 }));
    go('section');
    await urlHashAdapter.delete('a');
    expect(window.location.hash).toBe('#section');
    deliver();
    expect(await held()).toEqual({ b: 2 });
    expect(window.location.hash).toBe(`#${fragment({ b: 2 })}`);
  });

  it('puts the anchor back once an event says no record is left', async () => {
    await urlHashAdapter.set('b', 2);
    go(fragment({ a: 1 }));
    go('section');
    await urlHashAdapter.delete('a');
    expect(window.location.hash).toBe(`#${fragment({ b: 2 })}`);
    deliver();
    expect(await held()).toEqual({});
    expect(window.location.hash).toBe('#section');
  });

  it('keeps the linked records when the adapter is first used between the navigation and its event', async () => {
    const { createUrlHashRecords } = await import('./urlHashRecords');
    go(fragment({ a: 1, b: 2 }));
    go('section');
    const fresh = createUrlHashRecords(() => {});
    fresh.edit('c', '3');
    deliver();
    expect(Object.fromEntries(fresh.read())).toEqual({ a: '1', b: '2', c: '3' });
  });

  it('is settled once no event has come, so a later link replaces it', async () => {
    go('section');
    deliver();
    await urlHashAdapter.set('c', 3);
    await allHeard();
    window.history.replaceState(null, '', '#other');
    go(fragment({ d: 4 }));
    go('end');
    deliver();
    expect(await held()).toEqual({ d: 4 });
  });

  it('goes over records put in the URL without an event, which only the next event names', async () => {
    window.history.pushState(null, '', `#${fragment({ d: 4 })}`);
    go('end');
    await urlHashAdapter.set('e', 5);
    deliver();
    expect(await held()).toEqual({ d: 4, e: 5 });
  });

  it('is not made again after a change to the query, which sends no event', async () => {
    window.history.replaceState(null, '', `?q=1${window.location.hash}`);
    await urlHashAdapter.set('c', 3);
    await allHeard();
    go(fragment({ d: 4 }));
    go('end');
    deliver();
    expect(await held()).toEqual({ d: 4 });
    expect(window.location.search).toBe('?q=1');
    window.history.replaceState(null, '', window.location.pathname);
  });
});

it('warns again about a lossy value written after a link dropped the record', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  await urlHashAdapter.set('at', new Date(0));
  go(fragment({ a: 1 }));
  deliver();
  await urlHashAdapter.set('at', new Date(1));
  await urlHashAdapter.set('at', new Date(2));
  expect(warn).toHaveBeenCalledTimes(2);
});

describe('delivering a change to several subscribers', () => {
  it('tells each of them, though an earlier one writes the same key', async () => {
    stops.push(urlHashAdapter.subscribe!('', () => void urlHashAdapter.set('a', 9)));
    const heard = hear();
    go(fragment({ a: 2 }));
    deliver();
    expect(heard).toEqual([['a', 2]]);
    expect(await held()).toEqual({ a: 9 });
  });

  it('tells each of them, though an earlier one throws, and reports the throw', async () => {
    const thrown: unknown[] = [];
    const queue = globalThis.queueMicrotask;
    vi.spyOn(globalThis, 'queueMicrotask').mockImplementation((task) =>
      queue(() => {
        try {
          task();
        } catch (error) {
          thrown.push(error);
        }
      }),
    );
    const boom = new Error('boom');
    stops.push(urlHashAdapter.subscribe!('', () => { throw boom; }));
    const heard = hear();
    go(fragment({ a: 2 }));
    deliver();
    await Promise.resolve();
    expect(heard).toEqual([['a', 2]]);
    expect(thrown).toEqual([boom]);
  });
});

describe('a fragment write the browser ignores', () => {
  it('rejects and leaves the records as they were, landing when sent again', async () => {
    const replace = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
    await expect(urlHashAdapter.set('b', 2)).rejects.toThrow('did not take');
    await expect(urlHashAdapter.delete('a')).rejects.toThrow('did not take');
    replace.mockRestore();
    expect(await held()).toEqual({ a: 1 });
    await urlHashAdapter.set('b', 2);
    expect(await held()).toEqual({ a: 1, b: 2 });
  });

  it('keeps the records of an event it could not write, and writes them when the browser takes one again', async () => {
    vi.useFakeTimers();
    try {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const heard = hear();
      go(fragment({ a: 1, b: 2 }));
      go('section');
      await urlHashAdapter.set('c', 3);
      const replace = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {});
      deliver();
      expect(await held()).toEqual({ a: 1, b: 2, c: 3 });
      expect(heard).toEqual([['b', 2]]);
      expect(window.location.hash).toBe(`#${fragment({ a: 1, c: 3 })}`);
      vi.advanceTimersByTime(2000);
      expect(warn).toHaveBeenCalledTimes(1);
      replace.mockRestore();
      vi.advanceTimersByTime(5000);
      expect(window.location.hash).toBe(`#${fragment({ a: 1, b: 2, c: 3 })}`);
      expect(await held()).toEqual({ a: 1, b: 2, c: 3 });
    } finally {
      vi.useRealTimers();
    }
  });
});
