import { createMemoryAdapter, createRecordCache, type OwnedRecordCache } from '@weasel-js/storage';
import { expect, it, vi } from 'vitest';
import type { PrefGroup, PrefLiveParents } from '@weasel-js/prefs-schema';
import { createPrefsStore } from './store';
import { lineageSource } from './lineageSource';

const SCHEMA = {
  name: 'Gates',
  admits: ['where', 'who'],
  children: { max: { kind: 'number', name: 'Max', description: '', default: 40, scopes: [{ selector: 'where' }, { selector: 'who' }] } },
} satisfies PrefGroup;

/** A cache that says how many listeners it has. */
function counted(): { cache: OwnedRecordCache; listeners: () => number } {
  const inner = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' });
  let listeners = 0;
  const subscribe: OwnedRecordCache['subscribe'] = (listener) => {
    const stop = inner.subscribe(listener);
    listeners++;
    return () => {
      listeners--;
      stop();
    };
  };
  const cache = new Proxy(inner, { get: (_, key) => (key === 'subscribe' ? subscribe : Reflect.get(inner, key)) });
  return { cache, listeners: () => listeners };
}

/** Live parents that say how many stores listen, whose cleanup throws `atStop` where given one. */
function living(atStop?: Error): { given: PrefLiveParents; listeners: () => number } {
  let listeners = 0;
  const given: PrefLiveParents = {
    parentOf: () => undefined,
    subscribe: () => {
      listeners++;
      return () => {
        listeners--;
        if (atStop) throw atStop;
      };
    },
  };
  return { given, listeners: () => listeners };
}

const open = (cache: OwnedRecordCache, lineage: Record<string, PrefLiveParents>, onClose?: () => void) =>
  createPrefsStore(SCHEMA, cache, undefined, onClose, 0, undefined, lineage);

it('leaves no listener behind where a store fails to open over a cache another holds', () => {
  const { cache, listeners } = counted();
  const other = open(cache, {});
  const heard = vi.fn();
  other.subscribe(heard);
  const first = living();
  const refused = { parentOf: () => undefined, subscribe: () => { throw new Error('refused'); } };
  expect(() => open(cache, { where: first.given, who: refused })).toThrow('refused');
  expect(first.listeners()).toBe(0);
  expect(listeners()).toBe(1);
  other.set('max', 5);
  expect(heard).toHaveBeenCalledTimes(1);
});

it('throws what refused the open where ending an earlier subscription throws too', () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const stuck = new Error('stuck');
  const refused = { parentOf: () => undefined, subscribe: () => { throw new Error('refused'); } };
  expect(() => open(counted().cache, { where: living(stuck).given, who: refused })).toThrow('refused');
  expect(error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('"where"'), stuck);
  error.mockRestore();
});

it('closes in full where ending a subscription to parents throws, and reports it', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { cache, listeners } = counted();
  const stuck = new Error('stuck');
  const [first, second] = [living(stuck), living()];
  const onClose = vi.fn();
  const store = open(cache, { where: first.given, who: second.given }, onClose);
  const heard = vi.fn();
  store.subscribe(heard);
  store.set('max', 5);
  heard.mockClear();
  await expect(store.close()).resolves.toBe(true);
  expect([first.listeners(), second.listeners(), listeners()]).toEqual([0, 0, 0]);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('"where"'), stuck);
  error.mockRestore();
});

it('recomputes an evicted option chain without changing its answer', () => {
  const parentOf = vi.fn((option: string) => option === 'root' ? undefined : 'root');
  const { chainOf } = lineageSource(new Map(), new Set(['where']), { where: parentOf });
  const first = chainOf!('where', 'first');
  for (let i = 0; i < 256; i++) chainOf!('where', String(i));
  parentOf.mockClear();
  expect(chainOf!('where', 'first')).toEqual(first);
  expect(parentOf).toHaveBeenCalledWith('first');
});
