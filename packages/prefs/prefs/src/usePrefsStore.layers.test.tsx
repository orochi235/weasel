import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { lateStorage, testStorage } from './openLayers.fixture';
import { usePrefsStore } from './react';
import { group, number } from './store.notices.fixture';

const SCHEMA = group({ n: number(), m: number() });
const OTHER = group({ n: number(), k: number() });
afterEach(() => vi.restoreAllMocks());

const settle = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
const setup = () => {
  const [repo, user] = [testStorage({ n: 1 }), testStorage({ 'p.m': 2 })];
  const layers = [{ name: 'repo', storage: repo.storage, readOnly: true }, { name: 'user', storage: user.storage, prefix: 'p.' }];
  return { repo, user, layers, live: () => [repo.seen.live, user.seen.live] };
};

it('shares one store between components passing the same layers array, and closes it after the last unmounts', async () => {
  const { layers, live, user } = setup();
  const a = renderHook(() => usePrefsStore(SCHEMA, { layers }), { wrapper: StrictMode });
  const b = renderHook(() => usePrefsStore(SCHEMA, { layers }));
  await settle();
  const store = a.result.current;
  expect([b.result.current === store, store.values(), live()]).toEqual([true, { n: 1, m: 2 }, [1, 1]]);
  act(() => store.setLayer('repo', { values: { n: 5 } }));
  expect(b.result.current.get('n')).toBe(5);
  a.unmount();
  await settle();
  expect([store.closed, live()]).toEqual([false, [0, 1]]);
  act(() => store.set('m', 7));
  b.unmount();
  await settle();
  expect([store.closed, live(), user.held('p.m')]).toEqual([true, [0, 0], 7]);
});

it('opens another store for another array, over the same records', async () => {
  const { layers, live, user } = setup();
  const { result, rerender, unmount } = renderHook((given: { layers: typeof layers }) => usePrefsStore(SCHEMA, given), { initialProps: { layers } });
  const first = result.current;
  rerender({ layers });
  expect(result.current).toBe(first);
  act(() => first.set('m', 7));
  rerender({ layers: [...layers] });
  expect([result.current === first, result.current.get('m'), user.seen.reads]).toEqual([false, 7, 1]);
  await settle();
  expect([first.closed, live()]).toEqual([true, [1, 1]]);
  unmount();
  await settle();
  expect(live()).toEqual([0, 0]);
});

it('stores of other schemas, other arrays, and the other form hear each other over one storage and prefix', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { layers, live, user } = setup();
  const { storage } = user;
  const a = renderHook(() => usePrefsStore(SCHEMA, { layers }));
  const file = [{ name: 'file', storage, prefix: 'p.', readOnly: true }];
  const b = renderHook(() => usePrefsStore(OTHER, { layers: file }));
  const c = renderHook(() => usePrefsStore(OTHER, { storage, prefix: 'p.' }));
  const heard: unknown[] = [];
  a.result.current.subscribe((changes) => heard.push(['a', ...changes]));
  b.result.current.subscribe((changes) => heard.push(['b', ...changes]));
  act(() => c.result.current.set('k', 4));
  expect([b.result.current.get('k'), user.seen.reads]).toEqual([4, 1]);
  expect(heard).toEqual([['a'], ['b', { path: 'k', value: 4, origin: 'local' }]]);
  c.unmount();
  await settle();
  act(() => a.result.current.set('n', 9));
  expect(b.result.current.get('n')).toBe(9);
  expect(warn.mock.calls).toEqual([[expect.stringContaining('the nearer layer "repo" holds a value')]]);
  // One the stores opened, moved to by another.
  act(() => b.result.current.setLayer('file', { values: {} }));
  a.unmount();
  b.unmount();
  await settle();
  expect(live()).toEqual([0, 0]);
});

it('lets go of what it opened where a layer cannot be', async () => {
  const { layers, live } = setup();
  const { storage } = lateStorage(testStorage().storage);
  const migrations = [() => {}];
  const bad = testStorage();
  bad.storage.listSync = () => [['n', { f: () => 1 }]];
  expect(() => renderHook(() => usePrefsStore(SCHEMA, { layers: [...layers, { name: 'bad', storage: bad.storage }], writes: 'user', migrations }))).toThrow();
  expect(() => renderHook(() => usePrefsStore(SCHEMA, { layers: [{ name: 'late', storage }] }))).toThrow(/"late"/);
  await settle();
  expect([live(), bad.seen.live]).toEqual([[0, 0], 0]);
});
