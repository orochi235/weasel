import { describe, expect, it } from 'vitest';
import { createSelectionStore } from '@weasel-js/select';
import { asNodeId, type NodeId } from 'core/scene/types';
import { legalSelection } from './legalSelection';
import { readOnlySelection } from './readOnlySelection';
import type { SelectionApi } from '@weasel-js/routing';

const A = asNodeId('a');
const B = asNodeId('b');

function makeApi(): SelectionApi {
  const store = createSelectionStore<NodeId>([A]);
  const get = (): readonly NodeId[] => store.getSelection();
  const set = (ids: readonly NodeId[]): void => store.setSelection(ids);
  return {
    get current() { return get(); },
    get,
    set,
    add: (id) => set([...get(), id]),
    remove: (id) => set(get().filter((x) => x !== id)),
    toggle: (id) => set(get().includes(id) ? get().filter((x) => x !== id) : [...get(), id]),
    clear: () => set([]),
    contains: (id) => get().includes(id),
    intentOf: () => 'replace' as const,
    applyClick: (id) => set([id]),
    adapterMethods: { getSelection: get, setSelection: set },
  };
}

describe('readOnlySelection', () => {
  it('ignores every write, its adapter methods included', () => {
    const api = makeApi();
    const view = readOnlySelection(api);
    view.set([B]);
    view.add(B);
    view.remove(A);
    view.toggle(B);
    view.clear();
    view.applyClick(B, { shift: false, meta: false, ctrl: false });
    view.adapterMethods.setSelection([B]);
    expect(api.get()).toEqual([A]);
  });

  it('reads what the wrapped api holds now, not what it held when wrapped', () => {
    const api = makeApi();
    const view = readOnlySelection(api);
    api.set([B]);
    expect(view.current).toEqual([B]);
    expect(view.get()).toEqual([B]);
    expect(view.contains(B)).toBe(true);
    expect(view.contains(A)).toBe(false);
    expect(view.adapterMethods.getSelection()).toEqual([B]);
  });

  it('keeps the receiver of wrapped reads', () => {
    const api: SelectionApi = {
      ...makeApi(),
      get() { expect(this).toBe(api); return this.current; },
      contains(id) { expect(this).toBe(api); return this.current.includes(id); },
      intentOf() { return this === api ? 'replace' : 'toggle'; },
    };
    const view = readOnlySelection(api);
    expect(view.get()).toEqual([A]);
    expect(view.contains(A)).toBe(true);
    expect(view.intentOf({ shift: false, meta: false, ctrl: false })).toBe('replace');
  });

  it('answers one view per api', () => {
    const api = makeApi();
    expect(readOnlySelection(api)).toBe(readOnlySelection(api));
    expect(readOnlySelection(makeApi())).not.toBe(readOnlySelection(api));
  });

  it('keeps one set of adapter methods for an api rebuilt around the same ones', () => {
    const api = makeApi();
    const rebuilt: SelectionApi = { ...api, get current() { return api.current; } };
    const first = readOnlySelection(api);
    const second = readOnlySelection(rebuilt);
    expect(second).not.toBe(first);
    expect(second.adapterMethods).toBe(first.adapterMethods);
  });
});

it('keeps the receiver of legal selection methods', () => {
  const api: SelectionApi = {
    ...makeApi(),
    remove(id) { expect(this).toBe(api); this.set(this.current.filter((selected) => selected !== id)); },
    clear() { expect(this).toBe(api); this.set([]); },
    intentOf() { return this === api ? 'replace' : 'toggle'; },
  };
  const view = legalSelection(api, (ids) => ids);
  view.remove(A);
  expect(api.get()).toEqual([]);
  api.set([B]);
  view.clear();
  expect(api.get()).toEqual([]);
  expect(view.intentOf({ shift: false, meta: false, ctrl: false })).toBe('replace');
});
