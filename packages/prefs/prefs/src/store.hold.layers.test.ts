import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCKS_RECORD, type PrefGroup } from '@weasel-js/prefs-schema';
import type { PrefLayerSource } from './layers';
import { openPrefsSync } from './open';
import { settle, testStorage } from './openLayers.fixture';
import { autoRecord, emptyRecord } from './stamp';
import type { PrefChange, PrefsStore } from './store';
import { at, make, scoped, where } from './store.layerWrites.fixture';
import { group, MODE, number } from './store.notices.fixture';

const SCHEMA = group({ n: number(), m: number(), mine: number({ layers: ['project'] }), s: scoped(), a: number({ auto: {} }) });

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.restoreAllMocks(); });

/** A store over `repo`, which can lock, then `user`, the one writes go to. */
function opened(repo: PrefLayerSource, user: Record<string, unknown> = {}) {
  const own = testStorage(user);
  const store = openPrefsSync(SCHEMA, {
    layers: [{ name: 'project', canLock: true, ...repo }, { name: 'user', storage: own.storage }], writes: 'user',
  }) as PrefsStore<PrefGroup>;
  const heard: PrefChange[][] = [];
  store.subscribe((changes) => heard.push(changes));
  return { store, user: own, heard };
}

describe('holding values in a store of several layers', () => {
  it.each([
    ['nothing holds one', {}],
    ['the layer writes go to holds one', { user: { n: 1 } }],
    ['a nearer layer does', { project: { n: 1 }, user: { n: 2 } }],
    ['a nearer fixed one does', { flags: { n: 1 } }],
    ['only a farther one does', { shipped: { n: 1 } }],
    ['a nearer one locks it, holding one', { project: { [LOCKS_RECORD]: ['n'], n: 1 }, user: { n: 2 } }],
    ['a nearer one locks it, holding none', { project: { [LOCKS_RECORD]: ['n'] }, user: { n: 2 } }],
    ['a farther one locks it', { shipped: { [LOCKS_RECORD]: ['n'], n: 1 }, project: { n: 3 } }],
    ['a nearer one pins it empty', { project: { n: emptyRecord(0) } }],
  ])('reads the held value where %s, and all as before once released', (_, records) => {
    const { store, entries, heard } = make(SCHEMA, records);
    const [before, was] = [entries(), store.values()];
    const release = store.hold({ n: 50 });
    expect([store.get('n'), entries()]).toEqual([50, before]);
    expect(heard).toEqual([[{ path: 'n', value: 50, origin: 'local' }]]);
    release();
    expect([store.values(), entries()]).toEqual([was, before]);
    expect(heard.slice(1)).toEqual([[{ path: 'n', value: was.n, origin: 'local' }]]);
  });

  it('holds a pref one layer alone may hold, and one that is auto', () => {
    const { store } = make(SCHEMA, { project: { a: autoRecord(0) } });
    const release = store.hold({ mine: 3, a: 4 });
    expect([store.get('mine'), store.get('a'), store.isAuto('a')]).toEqual([3, 4, false]);
    release();
    expect([store.get('mine'), store.isAuto('a')]).toEqual([0, true]);
  });

  it('sets a split pref where a read under the held selector finds it', () => {
    const { store } = make(group({ mode: MODE, n: number({ scopes: [{ selector: 'mode' }] }) }), { project: { n: { $by: 'mode', $in: { light: 7 } }, mode: 'dark' }, user: { n: 1 } });
    store.hold({ n: 10, mode: 'light' });
    expect([store.get('mode'), store.get('n'), store.get('n', { at: { mode: 'dark' } })]).toEqual(['light', 10, 1]);
  });

  it('keeps writes to any layer, resets, and locks in memory', () => {
    const { store, entries } = make(SCHEMA, { project: { n: 1 }, user: { n: 2, s: where({ ui: 1 }, 2) } });
    const before = entries();
    const release = store.hold({ m: 5 });
    store.set('m', 6);
    store.set('n', 9, { layer: 'project' });
    store.reset('s', at('ui'));
    store.lock('n', { layer: 'project' });
    expect([store.get('m'), store.get('n'), store.get('s', at('ui')), store.blocked('n')]).toEqual([6, 9, 2, { why: 'locked', by: 'project' }]);
    expect([entries(), store.writable, store.layers().some(({ writable }) => writable)]).toEqual([before, false, false]);
    release();
    expect([entries(), store.get('m'), store.get('n'), store.get('s', at('ui')), store.blocked('n')]).toEqual([before, 0, 1, 1, undefined]);
    store.set('m', 7);
    expect(entries().user).not.toEqual(before.user);
  });

  it('reads a layer replaced during it once released', async () => {
    const [a, b] = [testStorage({ n: 1 }), testStorage({ n: 2, m: 3 })];
    const { store, heard } = opened({ storage: a.storage });
    const release = store.hold({ n: 50 });
    heard.length = 0;
    store.setLayer('project', { storage: b.storage });
    expect([store.get('n'), store.get('m'), heard]).toEqual([50, 0, []]);
    release();
    await settle();
    expect([store.get('n'), store.get('m'), a.seen.live]).toEqual([2, 3, 0]);
    expect(heard.flat().map(({ path, value }) => [path, value]).sort()).toEqual([['m', 3], ['n', 2]]);
    store.set('n', 4, { layer: 'project' });
    expect([await store.flush(), a.held('n'), b.held('n')]).toEqual([true, 1, 4]);
  });

  it('shows what other writers stored meanwhile once released', async () => {
    const repo = testStorage({ n: 1 });
    const { store, user } = opened({ storage: repo.storage });
    // The open's own writes, its version among them, land first.
    await store.flush();
    const release = store.hold({ n: 50 });
    await repo.peer.set('n', 8);
    await user.peer.set('m', 9);
    await settle();
    expect([store.get('n'), store.get('m')]).toEqual([50, 0]);
    release();
    expect([store.get('n'), store.get('m')]).toEqual([8, 9]);
  });

  it('gives way to a later hold, whose values are set over what storage has', () => {
    const { store } = make(SCHEMA, { project: { n: 1 } });
    const first = store.hold({ n: 50, m: 5 });
    const second = store.hold({ n: 60 });
    first();
    expect([store.get('n'), store.get('m')]).toEqual([60, 0]);
    second();
    expect(store.get('n')).toBe(1);
  });

  it('is told of once in a batch', () => {
    const { store, heard } = make(SCHEMA, { project: { n: 1 } });
    store.batch(() => {
      store.set('m', 2);
      store.hold({ n: 50 });
    });
    expect(heard.map((changes) => changes.map(({ path, value }) => [path, value]).sort())).toEqual([[['m', 2], ['n', 50]]]);
  });

  it('closes on what storage has, its own values gone and those queued before it sent', async () => {
    const repo = testStorage({ n: 1 });
    const { store, user } = opened({ storage: repo.storage });
    store.set('m', 2);
    const release = store.hold({ n: 50, m: 60 });
    store.set('m', 70);
    expect(await store.close()).toBe(true);
    release();
    expect([store.get('n'), store.get('m'), user.held('m'), repo.held('n')]).toEqual([1, 2, 2, 1]);
    store.hold({ n: 9 });
    expect(store.get('n')).toBe(1);
  });

  it('leaves a reset it began in the middle of to storage', () => {
    const { store, entries } = make(SCHEMA, { user: { n: 1, m: 2 } });
    let release = (): void => {};
    const stop = store.subscribe(() => {
      stop();
      release = store.hold({ n: 50 });
    });
    store.reset();
    expect([entries().user, store.get('n'), store.get('m')]).toEqual([[], 50, 0]);
    release();
    expect([store.get('n'), store.get('m')]).toEqual([0, 0]);
  });
});

it('keeps the default write destination held until release', () => {
  const store = openPrefsSync(SCHEMA, { layers: [{ name: 'project', values: {} }, { name: 'user', values: {} }] });
  const release = store.hold({ n: 50 });
  store.setLayer('project', { storage: testStorage().storage });
  expect(store.writes).toBeUndefined();
  release();
  expect(store.writes).toBe('project');
});

it('uses the replacement write destination when a new hold starts', () => {
  const store = openPrefsSync(SCHEMA, { layers: [{ name: 'project', values: {} }, { name: 'user', values: {} }] });
  const first = store.hold({ n: 50 });
  store.setLayer('user', { storage: testStorage().storage });
  const second = store.hold({ n: 60 });
  expect(store.writes).toBe('user');
  first();
  expect(store.get('n')).toBe(60);
  second();
});

it('holds a locked leaf in the layer that locks it even when the write layer is farther away', () => {
  const store = openPrefsSync(SCHEMA, {
    layers: [
      { name: 'near', values: {} },
      { name: 'project', values: {}, canLock: true, locks: ['n'] },
      { name: 'user', storage: testStorage().storage },
    ],
  });
  const release = store.hold({ n: 50 });
  expect(store.isSet('n', { layer: 'project' })).toBe(true);
  release();
  expect(store.isSet('n', { layer: 'project' })).toBe(false);
});

it('holds dependent values under the selector that the store can read', () => {
  const store = openPrefsSync(group({
    mode: { ...MODE, layers: ['project'] },
    gap: number({ scopes: [{ selector: 'mode' }] }),
  }), { layers: [{ name: 'user', storage: testStorage().storage }] });
  const before = store.get('mode');
  const release = store.hold({ mode: before === 'dark' ? 'light' : 'dark', gap: 10 });
  expect(store.get('mode')).toBe(before);
  expect(store.get('gap')).toBe(10);
  release();
});
