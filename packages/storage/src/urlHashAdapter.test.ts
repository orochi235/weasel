import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StorageChange } from './types';
import { urlHashAdapter } from './urlHashAdapter';
import { encodeUrlHash } from './urlHash';

const fragment = (records: Record<string, unknown>): string =>
  encodeUrlHash(JSON.stringify(Object.fromEntries(Object.entries(records).map(([k, v]) => [k, JSON.stringify(v)]))));

const stops: (() => void)[] = [];
/** The events of the navigations made so far, still to be delivered, as a browser queues them. */
let queued: HashChangeEvent[] = [];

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
});
