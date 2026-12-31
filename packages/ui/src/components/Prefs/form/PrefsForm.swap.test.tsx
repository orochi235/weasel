import { useState } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openPrefsSync, type PrefGroup, type PrefsStore } from '@weasel-js/prefs';
import { usePrefChoice, usePrefsState } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsForm } from '../index';
import { leaf, number, root } from './scoped.fixture';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const schema = root({ title: leaf('string', 'Title', '') });
const memory = () => createMemoryAdapter(new Map());
const layered = (): PrefsStore<PrefGroup> => openPrefsSync(schema, {
  layers: [{ name: 'project', storage: memory() }, { name: 'user', storage: memory() }], writes: 'project',
}) as PrefsStore<PrefGroup>;
const single = (): PrefsStore<PrefGroup> => openPrefsSync(schema, { storage: memory(), prefix: '' }) as PrefsStore<PrefGroup>;

function draw(first: PrefsStore<PrefGroup>) {
  let swap: (store: PrefsStore<PrefGroup>) => void = () => {};
  function App() {
    const [store, setStore] = useState(first);
    swap = setStore;
    return <PrefsForm {...usePrefsState(store).form} layout="list" />;
  }
  renderWithIcons(<App />);
  const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Title' });
  return { field, type: (text: string) => fireEvent.change(field(), { target: { value: text } }), swap: (store: PrefsStore<PrefGroup>) => act(() => swap(store)) };
}
const settle = () => act(() => void vi.advanceTimersByTime(5000));

it('writes text still waiting to the storage its layer had when it was typed', () => {
  const store = layered();
  const [had, next] = [memory(), memory()];
  store.setLayer('project', { storage: had });
  const { field, type } = draw(store);
  type('mine');
  expect(store.get('title' as never)).toBe('');
  act(() => store.setLayer('project', { storage: next }));
  settle();
  expect([field().value, store.get('title' as never)]).toEqual(['', '']);
  act(() => store.setLayer('project', { storage: had }));
  expect(field().value).toBe('mine');
});

it.each([['of one layer', single], ['of several layers', layered]])('writes text still waiting to the store %s it was typed over', (_, make) => {
  const [was, next] = [make(), make()];
  const { field, type, swap } = draw(was);
  type('mine');
  swap(next);
  settle();
  expect([was.get('title' as never), next.get('title' as never), field().value]).toEqual(['mine', '', '']);
  type('yours');
  settle();
  expect([was.get('title' as never), next.get('title' as never)]).toEqual(['mine', 'yours']);
});

it('holds the rows of a store whose one layer takes no write, until it does', () => {
  const store = openPrefsSync(root({ limit: number('Limit', { scopes: [] }) }), { layers: [{ name: 'project', label: 'Project', values: { limit: 3 } }] }) as PrefsStore<PrefGroup>;
  function App() {
    const { disabled } = usePrefChoice(store as never, 'limit' as never);
    return <><output>{String(disabled)}</output><PrefsForm {...usePrefsState(store).form} layout="list" /></>;
  }
  renderWithIcons(<App />);
  const field = () => screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Limit' });
  const takes = () => [!field().disabled && !field().readOnly, screen.getByRole('status').textContent, field().value];
  expect(takes()).toEqual([false, 'true', '3']);
  act(() => store.setLayer('project', { storage: createMemoryAdapter(new Map()) }));
  expect(takes()).toEqual([true, 'undefined', '40']);
  act(() => store.setLayer('project', undefined));
  expect(takes()).toEqual([false, 'true', '40']);
});
