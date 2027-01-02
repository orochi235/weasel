import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCKS_RECORD } from './layers';
import type { PrefChange } from './store';
import { alone, make, told } from './store.layerWrites.fixture';
import { group, number } from './store.notices.fixture';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());
const warnings = (): string[] => warn.mock.calls.map(([text]: unknown[]) => String(text));

describe('locking', () => {
  const schema = group({ gates: { name: 'Gates', children: { max: number(), min: number({ layers: ['user'] }) } } as never, n: number() });

  it('stores through the lock, and reads again after', () => {
    const { store, caches, heard, held } = make(schema, { user: { n: 5 }, project: { n: 9 }, flags: { n: 1 } });
    expect(store.get('n')).toBe(1);
    store.lock('n', { layer: 'project' });
    expect([store.get('n'), held().user, store.layers()[1]!.locks, caches.project.get(LOCKS_RECORD)]).toEqual([9, 5, ['n'], { $at: 0, value: ['n'] }]);
    store.set('n', 6);
    expect(held().user).toBe(5);
    store.set('n', 7, { layer: 'project' });
    expect(store.get('n')).toBe(7);
    store.unlock('n', { layer: 'project' });
    store.reset('n', { layer: 'project' });
    expect([store.get('n', { layer: 'project' }), caches.project.entries()]).toEqual([5, []]);
    expect(heard).toEqual([told('n', 9), told('n', 7), told('n', 1), []]);
  });

  it('with no value reads what lies behind', () => {
    const { store, heard } = make(schema, { flags: { n: 1 }, user: { n: 5 } });
    store.lock('n', { layer: 'project' });
    expect(store.get('n')).toBe(5);
    store.lock('gates', { layer: 'project' });
    store.lock(['gates', 'n'], { layer: 'project' });
    expect([heard, store.layers()[1]!.locks]).toEqual([[told('n', 5), []], ['n', 'gates']]);
    store.unlock(['gates', 'gates.max'], { layer: 'project' });
    expect([heard.length, store.layers()[1]!.locks]).toEqual([3, ['n']]);
  });

  it('warns and does nothing on a layer that can\'t lock', () => {
    const { store, entries } = make(schema);
    const before = JSON.stringify(entries());
    for (const layer of ['user', 'shipped', 'gone']) {
      store.lock('n', { layer });
      store.unlock('n', { layer });
    }
    expect([JSON.stringify(entries()), warnings().length]).toEqual([before, 6]);
  });

  it('skips a path that reaches no leaf the layer may hold', () => {
    const { store } = make(schema);
    store.lock(['nothing', 'gates.min', 'gates.max', 'gates.max'], { layer: 'project' });
    expect([store.layers()[1]!.locks, warnings().length]).toEqual([['gates.max'], 2]);
  });

  it('warns where a group\'s lock still holds what is unlocked, and lets a stale path go', () => {
    const { store } = make(schema, { project: { [LOCKS_RECORD]: ['gates', 'renamed'] } });
    store.unlock('gates.max', { layer: 'project' });
    expect([warnings().length, store.blocked('gates.max')]).toEqual([1, { why: 'locked', by: 'project' }]);
    store.unlock('renamed', { layer: 'project' });
    expect([warnings().length, store.layers()[1]!.locks]).toEqual([1, ['gates']]);
  });

  it('does not warn that a group lock covers a leaf the layer cannot hold', () => {
    const { store } = make(schema, { project: { [LOCKS_RECORD]: ['gates'] } });
    store.unlock('gates.min', { layer: 'project' });
    expect(warnings()).toEqual([]);
  });

  it('of a closed store, or a write to it, changes what it reads and no cache, and warns once', async () => {
    const { store, entries } = make(schema, { project: { n: 9 }, user: { n: 5 } });
    await store.close();
    const before = JSON.stringify(entries());
    store.set('n', 6, { layer: 'user' });
    store.set('gates.min', 4);
    expect([store.get('n', { layer: 'user' }), store.get('gates.min')]).toEqual([6, 4]);
    store.lock('n', { layer: 'project' });
    expect([store.blocked('n'), store.layers()[1]!.locks]).toEqual([{ why: 'locked', by: 'project' }, ['n']]);
    store.unlock('n', { layer: 'project' });
    expect([store.blocked('n'), store.layers()[1]!.locks]).toEqual([undefined, []]);
    expect([JSON.stringify(entries()), warnings()]).toEqual([before, [expect.stringContaining('closed store')]]);
  });

  it('is told of in a store with one layer that can', () => {
    const { store, cache } = alone(schema, {}, { canLock: true });
    const heard: PrefChange[][] = [];
    store.subscribe((changes) => heard.push(changes));
    store.lock('n', { layer: 'user' });
    store.set('n', 4);
    expect([heard, store.layers()[0]!.locks, cache.has(LOCKS_RECORD)]).toEqual([[[], told('n', 4)], ['n'], true]);
  });
});
