import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { createHistory, type Journal } from '@weasel-js/history';
import { usePathEditMode } from './usePathEditMode';

function scene() {
  return { history: createHistory({}), setActiveJournalAccessor: (_fn: (() => Journal | null) | null) => {} };
}

describe('usePathEditMode', () => {
  it('starts in path edit on the path it is given, and keeps one setup across renders', () => {
    const s = scene();
    const { result, rerender } = renderHook(() => usePathEditMode(s, { id: 'a' }));
    const first = result.current;
    expect(first.modes.current().id).toBe('path-edit');
    expect(first.machine.getActiveTargetId()).toBe('a');
    expect(first.pathEdit.editingId()).toBe('a');
    rerender();
    expect(result.current.modes).toBe(first.modes);
    expect(result.current.pathEdit).toBe(first.pathEdit);
  });

  it('starts in normal mode with no path, and closing the open one goes back there', () => {
    const s = scene();
    const { result } = renderHook(() => usePathEditMode(s));
    expect(result.current.modes.current().id).toBe('normal');
    act(() => result.current.pathEdit.setEditingId('a'));
    expect(result.current.modes.current().id).toBe('path-edit');
    act(() => result.current.pathEdit.setEditingId(null));
    expect(result.current.modes.current().id).toBe('normal');
  });

  it('journals the path-edit session on the scene history, landing as one entry when it closes', () => {
    const s = scene();
    const { result } = renderHook(() => usePathEditMode(s, { id: 'a' }));
    expect(result.current.machine.getActiveJournal()).not.toBeNull();
    act(() => result.current.pathEdit.setEditingId(null));
    expect(result.current.machine.getActiveJournal()).toBeNull();
  });

  it('reads the latest `editable`', () => {
    const s = scene();
    const { result, rerender } = renderHook(
      ({ allowed }: { allowed: boolean }) => usePathEditMode(s, { id: 'a', editable: allowed ? () => true : () => false }),
      { initialProps: { allowed: false } },
    );
    expect(result.current.pathEdit.editingId()).toBeNull();
    rerender({ allowed: true });
    expect(result.current.pathEdit.editingId()).toBe('a');
  });

  it('tells subscribers when a new `editable` closes the open path', () => {
    const s = scene();
    const { result, rerender } = renderHook(
      ({ allowed }: { allowed: boolean }) => usePathEditMode(s, { id: 'a', editable: allowed ? () => true : () => false }),
      { initialProps: { allowed: true } },
    );
    const heard = vi.fn();
    result.current.pathEdit.subscribe(heard);
    rerender({ allowed: true });
    expect(heard).not.toHaveBeenCalled();
    rerender({ allowed: false });
    expect(result.current.pathEdit.editingId()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(1);
  });
  it('does not tell subscribers again of a path they heard open between renders', () => {
    const s = scene();
    const { result, rerender } = renderHook(() => usePathEditMode(s, { editable: () => true }));
    const heard = vi.fn();
    result.current.pathEdit.subscribe(heard);
    act(() => result.current.pathEdit.setEditingId('a'));
    const told = heard.mock.calls.length;
    expect(told).toBeGreaterThan(0);
    rerender();
    expect(heard).toHaveBeenCalledTimes(told);
  });

  it('tells subscribers when a new `editable` closes a path opened between renders', () => {
    const s = scene();
    const { result, rerender } = renderHook(
      ({ allowed }: { allowed: boolean }) => usePathEditMode(s, { editable: allowed ? () => true : () => false }),
      { initialProps: { allowed: true } },
    );
    const heard = vi.fn();
    result.current.pathEdit.subscribe(heard);
    // Opened outside React, so the hook's owner does not render.
    result.current.pathEdit.setEditingId('a');
    const told = heard.mock.calls.length;
    rerender({ allowed: false });
    expect(result.current.pathEdit.editingId()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(told + 1);
  });
});
