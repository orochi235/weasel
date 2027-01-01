import { afterEach, expect, it, vi } from 'vitest';
import { createMemoryAdapter } from '@weasel-js/storage';
import { openPrefsSync, pref } from './index';

afterEach(() => vi.restoreAllMocks());

const schema = pref.group('Prefs', { name: pref.string('Name', '') });
const open = () => {
  const [first, second] = [new Map<string, unknown>(), new Map<string, unknown>()];
  const store = openPrefsSync(schema, { layers: [{ name: 'project', storage: createMemoryAdapter(first) }] });
  return { store, first, second, replace: () => store.setLayer('project', { storage: createMemoryAdapter(second) }) };
};

it('is heard while a write still goes to the storage being replaced', async () => {
  const { store, first, second, replace } = open();
  store.beforeSetLayer(() => store.set('name', 'typed'));
  replace();
  await store.flush();
  expect([first.has('name'), second.has('name'), store.get('name')]).toEqual([true, false, '']);
});

it('is not heard once stopped, nor for a source the layer has already', () => {
  const { store, replace } = open();
  const heard = vi.fn();
  const stop = store.beforeSetLayer(heard);
  store.setLayer('project', undefined);
  store.setLayer('project', undefined);
  expect(heard).toHaveBeenCalledTimes(1);
  stop();
  replace();
  expect(heard).toHaveBeenCalledTimes(1);
});

it('leaves a store closed on hearing it as it was', () => {
  const { store, first, replace } = open();
  store.set('name', 'kept');
  store.beforeSetLayer(() => void store.close());
  replace();
  expect(store.get('name')).toBe('kept');
  expect(first.has('name')).toBe(true);
});

it('lets a replacement listener empty the old layer without reentering itself', () => {
  const { store, replace } = open();
  const heard = vi.fn(() => store.setLayer('project', undefined));
  store.beforeSetLayer(heard);
  replace();
  expect(heard).toHaveBeenCalledTimes(1);
});
