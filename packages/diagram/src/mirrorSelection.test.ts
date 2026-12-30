import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useMirroredSelection } from './mirrorSelection';

const api = (current: string[]) => ({ get: () => current as never[], set: vi.fn() });

describe('useMirroredSelection', () => {
  it('pushes the prop into the canvas selection', () => {
    const sel = api([]);
    renderHook(() => useMirroredSelection(sel, 'a', undefined));
    expect(sel.set).toHaveBeenCalledWith(['a']);
  });

  it('reports what a click left selected', () => {
    const onSelect = vi.fn();
    const { result } = renderHook(() => useMirroredSelection(api(['b']), null, onSelect));
    result.current();
    expect(onSelect).toHaveBeenCalledWith('b', ['b']);
  });

  it('reports a re-click on the node already selected', () => {
    const onSelect = vi.fn();
    const { result } = renderHook(() => useMirroredSelection(api(['a']), 'a', onSelect));
    result.current();
    expect(onSelect).toHaveBeenCalledWith('a', ['a']);
  });

  it('reports null for a click that cleared the selection', () => {
    const onSelect = vi.fn();
    const { result } = renderHook(() => useMirroredSelection(api([]), 'a', onSelect));
    result.current();
    expect(onSelect).toHaveBeenCalledWith(null, []);
  });

  it('does not report on mount, so a controlled prop is never cleared', () => {
    const onSelect = vi.fn();
    renderHook(() => useMirroredSelection(api([]), 'a', onSelect));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('does not push when the two agree', () => {
    const sel = api(['a']);
    renderHook(() => useMirroredSelection(sel, 'a', undefined));
    expect(sel.set).not.toHaveBeenCalled();
  });

  it('reports the latest pick and every id picked', () => {
    const onSelect = vi.fn();
    const { result } = renderHook(() => useMirroredSelection(api(['a', 'b']), null, onSelect));
    result.current();
    expect(onSelect).toHaveBeenCalledWith('b', ['a', 'b']);
  });

  it('leaves a pick of several alone when handed its latest id, and pushes one it is not', () => {
    const sel = api(['a', 'b']);
    const { rerender } = renderHook(({ id }) => useMirroredSelection(sel, id, undefined), { initialProps: { id: 'b' } });
    expect(sel.set).not.toHaveBeenCalled();
    rerender({ id: 'a' });
    expect(sel.set).toHaveBeenCalledWith(['a']);
  });

  it('pushes a set, and not one the selection holds in another order', () => {
    const sel = api(['b', 'a']);
    const { rerender } = renderHook(({ ids }) => useMirroredSelection(sel, ids, undefined), { initialProps: { ids: ['a', 'b'] as readonly string[] } });
    expect(sel.set).not.toHaveBeenCalled();
    rerender({ ids: ['a', 'c'] });
    expect(sel.set).toHaveBeenCalledWith(['a', 'c']);
  });

  it('pushes a set holding an id twice as that id alone, deselecting the rest', () => {
    const sel = api(['a', 'b']);
    renderHook(() => useMirroredSelection(sel, ['a', 'a'], undefined));
    expect(sel.set).toHaveBeenCalledWith(['a']);
  });

  it('pushes an unchanged prop into a store swapped in, and reports a later change in it once', async () => {
    const store = (current: readonly string[]) => {
      const listeners = new Set<() => void>();
      return {
        get: () => current as never[],
        set: vi.fn((ids: readonly string[]) => { current = ids; listeners.forEach((l) => l()); }),
        subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
      };
    };
    const onSelect = vi.fn();
    const first = store(['a']);
    const { rerender } = renderHook(({ s }) => useMirroredSelection(s, 'a', onSelect, s.subscribe), { initialProps: { s: first } });
    const second = store([]);
    rerender({ s: second });
    expect(second.set).toHaveBeenCalledWith(['a']);
    second.set(['b']);
    await Promise.resolve();
    expect(onSelect.mock.calls).toEqual([['b', ['b']]]);
  });
});

it.each([false, true])('retries a partial selection unless the user picks a node (%s)', async (userPicks) => {
  let current: readonly string[] = [];
  const reachable = new Set<string>();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const selection = {
    get: () => current as never[],
    set: (ids: readonly string[]) => { current = ids.filter((id) => reachable.has(id)); notify(); },
  };
  const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
  const onSelect = vi.fn();
  renderHook(() => useMirroredSelection(selection, ['a', 'b'], onSelect, subscribe));
  reachable.add('a');
  notify();
  await Promise.resolve();
  expect(current).toEqual(['a']);
  if (userPicks) {
    reachable.add('c');
    selection.set(['c']);
    await Promise.resolve();
  }
  reachable.add('b');
  notify();
  await Promise.resolve();
  expect(current).toEqual(userPicks ? ['c'] : ['a', 'b']);
  expect(onSelect.mock.calls).toEqual(userPicks ? [['c', ['c']]] : []);
});
